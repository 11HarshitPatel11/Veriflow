process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Workflow = require('../src/modules/workflow/workflow.model');
const Comment = require('../src/modules/comment/comment.model');
const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Smart Notifications STEP 6: Unified Decision Log API', () => {
    let orgA;
    let orgB;
    let user1;
    let user2;
    let token1;
    let proj1;
    let proj2;
    let wf1;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        orgA = await Organization.create({ name: 'Dec Org A', nameLower: 'dec org a', slug: 'dec-org-a' });
        orgB = await Organization.create({ name: 'Dec Org B', nameLower: 'dec org b', slug: 'dec-org-b' });

        user1 = await User.create({
            name: 'Alice', email: 'alice.dec@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'ADMIN' }],
        });
        user2 = await User.create({
            name: 'Bob', email: 'bob.dec@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'MEMBER' }],
        });
        token1 = signToken(user1._id);

        proj1 = await Project.create({ orgId: orgA._id, key: 'ENG', name: 'Engineering', createdBy: user1._id });
        proj2 = await Project.create({ orgId: orgA._id, key: 'OPS', name: 'Operations', createdBy: user1._id });

        const task1 = await Task.create({
            orgId: orgA._id, projectId: proj1._id, number: 1, title: 'Adopt Redis',
            status: 'in_progress', reporterId: user1._id, order: 'a0',
        });
        const task2 = await Task.create({
            orgId: orgA._id, projectId: proj2._id, number: 4, title: 'Use BullMQ',
            status: 'todo', reporterId: user2._id, order: 'a0',
        });

        wf1 = await Workflow.create({
            orgId: orgA._id, title: 'SOC2 Vendor Approval', description: 'Approve vendor',
            type: 'APPROVAL', status: 'SUBMITTED', createdBy: user1._id,
            approvalSteps: [{ level: 1, role: 'ADMIN', status: 'PENDING' }],
        });

        const d1 = new Date('2026-12-01T10:00:00.000Z');
        const d2 = new Date('2026-12-02T10:00:00.000Z');
        const d3 = new Date('2026-12-03T10:00:00.000Z');

        await Comment.create({
            entityType: 'TASK', taskId: task1._id, orgId: orgA._id, authorId: user1._id,
            message: 'Decided on Redis cluster for sessions', isDecision: true,
            createdAt: d1, updatedAt: d1,
        });
        await Comment.create({
            entityType: 'TASK', taskId: task2._id, orgId: orgA._id, authorId: user2._id,
            message: 'Decided on BullMQ for delayed jobs', isDecision: true,
            createdAt: d2, updatedAt: d2,
        });
        await Comment.create({
            entityType: 'WORKFLOW', workflowId: wf1._id, orgId: orgA._id, authorId: user1._id,
            message: 'Approved SOC2 vendor scope', isDecision: true,
            createdAt: d3, updatedAt: d3,
        });
        // Non-decision comment + foreign org decision comment should NOT appear
        await Comment.create({
            entityType: 'TASK', taskId: task1._id, orgId: orgA._id, authorId: user1._id,
            message: 'Just a regular comment', isDecision: false,
        });
        await Comment.create({
            entityType: 'WORKFLOW', workflowId: wf1._id, orgId: orgB._id, authorId: user1._id,
            message: 'Foreign org decision', isDecision: true,
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('aggregates task + workflow decisions, enforces orgId scope, filters, and cursor paginates', async () => {
        const res = await request(app)
            .get('/api/decisions')
            .set('Authorization', `Bearer ${token1}`)
            .set('x-org-id', orgA._id.toString());

        expect(res.status).toBe(200);
        const { decisions, nextCursor } = res.body.data;
        expect(nextCursor).toBeNull();
        expect(decisions).toHaveLength(3);
        expect(decisions[0].type).toBe('workflow');
        expect(decisions[0].entityTitle).toBe('SOC2 Vendor Approval');
        expect(decisions[1].entityKey).toBe('OPS-4');
        expect(decisions[1].projectName).toBe('Operations');
        expect(decisions[2].entityKey).toBe('ENG-1');
        expect(decisions[2].authorName).toBe('Alice');

        // Filter by projectId
        const byProj = await request(app)
            .get(`/api/decisions?projectId=${proj1._id}`)
            .set('Authorization', `Bearer ${token1}`)
            .set('x-org-id', orgA._id.toString());
        expect(byProj.status).toBe(200);
        expect(byProj.body.data.decisions).toHaveLength(1);
        expect(byProj.body.data.decisions[0].entityKey).toBe('ENG-1');

        // Filter by workflowId
        const byWf = await request(app)
            .get(`/api/decisions?workflowId=${wf1._id}`)
            .set('Authorization', `Bearer ${token1}`)
            .set('x-org-id', orgA._id.toString());
        expect(byWf.status).toBe(200);
        expect(byWf.body.data.decisions).toHaveLength(1);
        expect(byWf.body.data.decisions[0].type).toBe('workflow');

        // Filter by authorId + text q
        const byQuery = await request(app)
            .get(`/api/decisions?authorId=${user2._id}&q=BullMQ`)
            .set('Authorization', `Bearer ${token1}`)
            .set('x-org-id', orgA._id.toString());
        expect(byQuery.status).toBe(200);
        expect(byQuery.body.data.decisions).toHaveLength(1);
        expect(byQuery.body.data.decisions[0].entityKey).toBe('OPS-4');

        // Cursor pagination (limit=2)
        const page1 = await request(app)
            .get('/api/decisions?limit=2')
            .set('Authorization', `Bearer ${token1}`)
            .set('x-org-id', orgA._id.toString());
        expect(page1.status).toBe(200);
        expect(page1.body.data.decisions).toHaveLength(2);
        expect(page1.body.data.nextCursor).toBeTruthy();

        const page2 = await request(app)
            .get(`/api/decisions?limit=2&cursor=${page1.body.data.nextCursor}`)
            .set('Authorization', `Bearer ${token1}`)
            .set('x-org-id', orgA._id.toString());
        expect(page2.status).toBe(200);
        expect(page2.body.data.decisions).toHaveLength(1);
        expect(page2.body.data.nextCursor).toBeNull();

        // Foreign org -> 403
        const foreign = await request(app)
            .get('/api/decisions')
            .set('Authorization', `Bearer ${token1}`)
            .set('x-org-id', orgB._id.toString());
        expect(foreign.status).toBe(403);

        // Zod .strict() -> 400
        const bad = await request(app)
            .get('/api/decisions?unexpected=1')
            .set('Authorization', `Bearer ${token1}`)
            .set('x-org-id', orgA._id.toString());
        expect(bad.status).toBe(400);
    });
});
