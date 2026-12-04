process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');
const {
    computeTaskHealthScore,
    processNightlyHealthScores,
} = require('../dist/modules/task/healthScore.service');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('USP STEP 4: Task Health Score Rules, Batch Job & Query Filter', () => {
    let org;
    let user;
    let token;
    let project;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        org = await Organization.create({ name: 'Health Org', nameLower: 'health org', slug: 'health-org' });
        user = await User.create({
            name: 'Health User', email: 'health@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'ADMIN' }],
        });
        token = signToken(user._id);
        project = await Project.create({ orgId: org._id, key: 'HLT', name: 'Health Proj', createdBy: user._id });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('computeTaskHealthScore applies all 5 deductions, stacks them, and clamps to 0', () => {
        const now = new Date('2026-12-15T00:00:00.000Z');
        const elevenDaysAgo = new Date('2026-12-03T00:00:00.000Z');
        const yesterday = new Date('2026-12-14T00:00:00.000Z');

        // Healthy task
        expect(
            computeTaskHealthScore(
                {
                    status: 'in_progress',
                    assigneeId: user._id,
                    dueDate: new Date('2026-12-20T00:00:00.000Z'),
                    estimateHours: 8,
                    updatedAt: now,
                    isBlocked: false,
                    blockedForHours: 0,
                },
                now.getTime()
            )
        ).toEqual({ score: 100, reasons: [] });

        // Stack all 5 penalties: -30 -20 -25 -20 -10 = -105 => clamped to 0
        const worst = computeTaskHealthScore(
            {
                status: 'in_progress',
                assigneeId: null,
                dueDate: yesterday,
                estimateHours: 0,
                updatedAt: elevenDaysAgo,
                isBlocked: true,
                blockedForHours: 80,
            },
            now.getTime()
        );
        expect(worst.score).toBe(0);
        expect(worst.reasons).toHaveLength(5);

        // Backlog unassigned without estimate is not penalized for assignee/estimate
        const backlog = computeTaskHealthScore(
            {
                status: 'backlog',
                assigneeId: null,
                dueDate: null,
                estimateHours: 0,
                updatedAt: elevenDaysAgo,
                isBlocked: false,
                blockedForHours: 0,
            },
            now.getTime()
        );
        expect(backlog.score).toBe(100);
    });

    test('processNightlyHealthScores updates tasks in DB and GET /api/tasks?healthBelow=70 filters them', async () => {
        const oldDate = new Date(Date.now() - 12 * 86_400_000);
        await Task.create({
            orgId: org._id, projectId: project._id, number: 1, title: 'Healthy Task',
            status: 'in_progress', assigneeId: user._id, reporterId: user._id,
            estimateHours: 5, order: 'a0',
        });
        const sick = await Task.create({
            orgId: org._id, projectId: project._id, number: 2, title: 'Sick Task',
            status: 'in_progress', assigneeId: null, reporterId: user._id,
            estimateHours: 0, dueDate: new Date(Date.now() - 86_400_000), order: 'a1',
        });
        await Task.collection.updateOne({ _id: sick._id }, { $set: { updatedAt: oldDate } });

        const summary = await processNightlyHealthScores();
        expect(summary.tasksUpdated).toBe(2);

        const sickDoc = await Task.findById(sick._id).lean();
        expect(sickDoc.healthScore.score).toBeLessThan(70);

        const res = await request(app)
            .get('/api/tasks?healthBelow=70')
            .set('Authorization', `Bearer ${token}`)
            .set('x-org-id', org._id.toString());
        expect(res.status).toBe(200);
        expect(res.body.data.tasks.map((t) => t._id)).toEqual([sick._id.toString()]);
    });
});
