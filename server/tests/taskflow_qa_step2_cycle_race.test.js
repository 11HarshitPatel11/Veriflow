const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');

const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');
const { addBlocker } = require('../dist/modules/task/task.service');

function graphHasCycle(tasks) {
    const blockedByMap = new Map();
    for (const t of tasks) {
        blockedByMap.set(t._id.toString(), (t.blockedBy || []).map((id) => id.toString()));
    }
    const state = new Map(); // 0=unvisited, 1=visiting, 2=done
    function dfs(id) {
        const st = state.get(id) || 0;
        if (st === 1) return true;
        if (st === 2) return false;
        state.set(id, 1);
        for (const p of blockedByMap.get(id) || []) {
            if (dfs(p)) return true;
        }
        state.set(id, 2);
        return false;
    }
    for (const id of blockedByMap.keys()) {
        if (dfs(id)) return true;
    }
    return false;
}

describe('QA STEP 2: Concurrent Blocker Cycle Race', () => {
    let org;
    let user;
    let project;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        org = await Organization.create({ name: 'Race Org', nameLower: 'race org', slug: 'race-org' });
        user = await User.create({
            name: 'Race User', email: 'race@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'ADMIN' }],
        });
        project = await Project.create({
            orgId: org._id, key: 'RACE', name: 'Race Project', createdBy: user._id,
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('2-node concurrent race (A->B and B->A) repeated 20 times: exactly 1 succeeds, 1 gets 409, graph stays acyclic', async () => {
        for (let i = 0; i < 20; i++) {
            await Task.deleteMany({ orgId: org._id });
            const [a, b] = await Task.create([
                { orgId: org._id, projectId: project._id, number: i * 2 + 1, title: 'A', reporterId: user._id, order: 'a0' },
                { orgId: org._id, projectId: project._id, number: i * 2 + 2, title: 'B', reporterId: user._id, order: 'a1' },
            ]);

            const results = await Promise.allSettled([
                addBlocker({ taskId: b._id.toString(), blockerId: a._id.toString(), orgId: org._id.toString(), actorId: user._id.toString() }),
                addBlocker({ taskId: a._id.toString(), blockerId: b._id.toString(), orgId: org._id.toString(), actorId: user._id.toString() }),
            ]);

            const fulfilled = results.filter((r) => r.status === 'fulfilled');
            const rejected = results.filter((r) => r.status === 'rejected');

            expect(fulfilled).toHaveLength(1);
            expect(rejected).toHaveLength(1);
            expect(rejected[0].reason.statusCode).toBe(409);

            const committed = await Task.find({ orgId: org._id, projectId: project._id }).lean();
            expect(graphHasCycle(committed)).toBe(false);
        }
    });

    test('3-node concurrent ring (A->B, B->C, C->A) repeated 20 times: at most 2 succeed, loser gets 409, graph stays acyclic', async () => {
        for (let i = 0; i < 20; i++) {
            await Task.deleteMany({ orgId: org._id });
            const [a, b, c] = await Task.create([
                { orgId: org._id, projectId: project._id, number: i * 3 + 1, title: 'A', reporterId: user._id, order: 'a0' },
                { orgId: org._id, projectId: project._id, number: i * 3 + 2, title: 'B', reporterId: user._id, order: 'a1' },
                { orgId: org._id, projectId: project._id, number: i * 3 + 3, title: 'C', reporterId: user._id, order: 'a2' },
            ]);

            const results = await Promise.allSettled([
                addBlocker({ taskId: b._id.toString(), blockerId: a._id.toString(), orgId: org._id.toString(), actorId: user._id.toString() }),
                addBlocker({ taskId: c._id.toString(), blockerId: b._id.toString(), orgId: org._id.toString(), actorId: user._id.toString() }),
                addBlocker({ taskId: a._id.toString(), blockerId: c._id.toString(), orgId: org._id.toString(), actorId: user._id.toString() }),
            ]);

            const fulfilled = results.filter((r) => r.status === 'fulfilled');
            const rejected = results.filter((r) => r.status === 'rejected');

            expect(fulfilled).toHaveLength(2);
            expect(rejected).toHaveLength(1);
            expect(rejected[0].reason.statusCode).toBe(409);

            const committed = await Task.find({ orgId: org._id, projectId: project._id }).lean();
            expect(graphHasCycle(committed)).toBe(false);
        }
    });
});
