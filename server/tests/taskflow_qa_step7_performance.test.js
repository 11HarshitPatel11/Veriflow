process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');
const { getProjectBlockerGraph } = require('../dist/modules/task/task.service');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

function extractWinningIndex(plan) {
    if (!plan) return null;
    if (plan.indexName) return plan.indexName;
    if (plan.inputStage) return extractWinningIndex(plan.inputStage);
    if (Array.isArray(plan.inputStages)) {
        for (const s of plan.inputStages) {
            const found = extractWinningIndex(s);
            if (found) return found;
        }
    }
    return null;
}

describe('QA STEP 7: Performance Benchmarks & Index Explain', () => {
    let org;
    let user;
    let token;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        org = await Organization.create({ name: 'Perf Org', nameLower: 'perf org', slug: 'perf-org' });
        user = await User.create({
            name: 'Perf User', email: 'perf@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'ADMIN' }],
        });
        token = signToken(user._id);
    });

    afterAll(async () => {
        await closeDB();
    });

    test('500-node blocker-graph DB+analysis timing', async () => {
        const project = await Project.create({ orgId: org._id, key: 'PRF', name: 'Perf 500', createdBy: user._id });
        const ids = Array.from({ length: 500 }, () => new mongoose.Types.ObjectId());
        const docs = ids.map((id, i) => ({
            _id: id,
            orgId: org._id,
            projectId: project._id,
            number: i + 1,
            title: `Node ${i + 1}`,
            status: 'todo',
            reporterId: user._id,
            order: `a${String(i).padStart(4, '0')}`,
            blockedBy: i >= 50 ? [ids[i - 50]] : [],
        }));
        await Task.insertMany(docs);

        const t0 = performance.now();
        const graph = await getProjectBlockerGraph(project._id.toString(), org._id.toString());
        const elapsedMs = performance.now() - t0;

        console.log(`[Perf] 500-node getProjectBlockerGraph: ${elapsedMs.toFixed(2)}ms (nodes=${graph.nodes.length}, edges=${graph.edges.length})`);
        expect(graph.nodes).toHaveLength(500);
        expect(graph.edges).toHaveLength(450);
    });

    test('10,000-task list cursor pagination timing & explain() winning index', async () => {
        const project = await Project.create({ orgId: org._id, key: 'BIG', name: 'Perf 10k', createdBy: user._id });
        const statuses = ['backlog', 'todo', 'in_progress', 'in_review', 'done'];
        const batch = [];
        for (let i = 0; i < 10000; i++) {
            batch.push({
                orgId: org._id,
                projectId: project._id,
                number: i + 1,
                title: `Task ${i + 1}`,
                status: statuses[i % statuses.length],
                reporterId: user._id,
                order: `k${String(i).padStart(6, '0')}`,
            });
        }
        await Task.insertMany(batch);

        const t1 = performance.now();
        const page1 = await request(app)
            .get(`/api/projects/${project._id}/tasks?status=todo&limit=50`)
            .set('Authorization', `Bearer ${token}`)
            .set('x-org-id', org._id.toString());
        const page1Ms = performance.now() - t1;

        expect(page1.status).toBe(200);
        expect(page1.body.data.tasks).toHaveLength(50);
        expect(page1.body.data.nextCursor).toBeTruthy();

        const t2 = performance.now();
        const page2 = await request(app)
            .get(`/api/projects/${project._id}/tasks?status=todo&limit=50&cursor=${page1.body.data.nextCursor}`)
            .set('Authorization', `Bearer ${token}`)
            .set('x-org-id', org._id.toString());
        const page2Ms = performance.now() - t2;

        expect(page2.status).toBe(200);
        expect(page2.body.data.tasks).toHaveLength(50);

        const explainRes = await Task.find({
            orgId: org._id,
            projectId: project._id,
            status: 'todo',
        })
            .sort({ order: 1 })
            .explain('executionStats');

        const winningPlan = explainRes.queryPlanner?.winningPlan;
        const winningIndex = extractWinningIndex(winningPlan);

        console.log(`[Perf] 10,000-task list page1=${page1Ms.toFixed(2)}ms, page2=${page2Ms.toFixed(2)}ms, winningIndex=${winningIndex}`);
        expect(winningIndex).toBe('orgId_1_projectId_1_status_1_order_1');
    }, 30000);
});
