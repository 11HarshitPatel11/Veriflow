process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Notification = require('../src/modules/notification/notification.model');
const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('TaskFlow Gaps STEP 1: Task Comments API (/api/tasks/:id/comments)', () => {
    let orgA;
    let orgB;
    let alice;
    let bob;
    let foreign;
    let tokenAlice;
    let tokenBob;
    let tokenForeign;
    let projectA;
    let taskA;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        orgA = await Organization.create({ name: 'Com Org A', nameLower: 'com org a', slug: 'com-org-a' });
        orgB = await Organization.create({ name: 'Com Org B', nameLower: 'com org b', slug: 'com-org-b' });

        alice = await User.create({
            name: 'Alice', email: 'alice@com.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'ADMIN' }],
        });
        bob = await User.create({
            name: 'Bob', email: 'bob@com.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'EMPLOYEE' }],
        });
        foreign = await User.create({
            name: 'Eve', email: 'eve@com.test', password: 'Password123!',
            organizations: [{ orgId: orgB._id, role: 'ADMIN' }],
        });

        tokenAlice = signToken(alice._id);
        tokenBob = signToken(bob._id);
        tokenForeign = signToken(foreign._id);

        projectA = await Project.create({ orgId: orgA._id, key: 'COM', name: 'Comments Proj', createdBy: alice._id });
        taskA = await Task.create({
            orgId: orgA._id, projectId: projectA._id, number: 10, title: 'Discuss API',
            reporterId: alice._id, order: 'a0',
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('CRUD, orgId isolation, @mention notification, and isDecision pin', async () => {
        // Cross-org GET -> 404
        const crossGet = await request(app)
            .get(`/api/tasks/${taskA._id}/comments`)
            .set('Authorization', `Bearer ${tokenForeign}`)
            .set('x-org-id', orgB._id.toString());
        expect(crossGet.status).toBe(404);

        // Create comment with @Bob mention and isDecision: true
        const createRes = await request(app)
            .post(`/api/tasks/${taskA._id}/comments`)
            .set('Authorization', `Bearer ${tokenAlice}`)
            .set('x-org-id', orgA._id.toString())
            .send({ message: 'Hey @Bob let us ship REST v2', isDecision: true });
        expect(createRes.status).toBe(201);
        expect(createRes.body.entityType).toBe('TASK');
        expect(createRes.body.isDecision).toBe(true);
        const commentId = createRes.body._id;

        // Bob receives mention notification linking to the task
        const notifs = await Notification.find({ userId: bob._id, orgId: orgA._id }).lean();
        expect(notifs).toHaveLength(1);
        expect(notifs[0].message).toContain('mentioned you');
        expect(notifs[0].link).toContain(`task=COM-10`);

        // GET comments returns list
        const listRes = await request(app)
            .get(`/api/tasks/${taskA._id}/comments`)
            .set('Authorization', `Bearer ${tokenBob}`)
            .set('x-org-id', orgA._id.toString());
        expect(listRes.status).toBe(200);
        expect(listRes.body).toHaveLength(1);
        expect(listRes.body[0].isDecision).toBe(true);

        // Bob cannot edit Alice's comment -> 403
        const bobEdit = await request(app)
            .put(`/api/tasks/${taskA._id}/comments/${commentId}`)
            .set('Authorization', `Bearer ${tokenBob}`)
            .set('x-org-id', orgA._id.toString())
            .send({ message: 'Hijack' });
        expect(bobEdit.status).toBe(403);

        // Alice updates message & unpins decision
        const aliceEdit = await request(app)
            .put(`/api/tasks/${taskA._id}/comments/${commentId}`)
            .set('Authorization', `Bearer ${tokenAlice}`)
            .set('x-org-id', orgA._id.toString())
            .send({ message: 'Updated decision text', isDecision: false });
        expect(aliceEdit.status).toBe(200);
        expect(aliceEdit.body.isEdited).toBe(true);
        expect(aliceEdit.body.isDecision).toBe(false);

        // Alice deletes comment
        const delRes = await request(app)
            .delete(`/api/tasks/${taskA._id}/comments/${commentId}`)
            .set('Authorization', `Bearer ${tokenAlice}`)
            .set('x-org-id', orgA._id.toString());
        expect(delRes.status).toBe(200);

        const afterDel = await request(app)
            .get(`/api/tasks/${taskA._id}/comments`)
            .set('Authorization', `Bearer ${tokenAlice}`)
            .set('x-org-id', orgA._id.toString());
        expect(afterDel.body).toHaveLength(0);
    });
});
