const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Notification = require('../src/modules/notification/notification.model');

const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');
const {
    moveTask,
    addBlocker,
    removeBlocker,
    getProjectBlockerGraph,
    enrichTasksWithBlockState,
} = require('../dist/modules/task/task.service');

describe('TaskFlow STEP 4: Blocker Service, Unblock Notifications & Graph Integration', () => {
    let org;
    let otherOrg;
    let user;
    let assignee;
    let project;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        org = await Organization.create({ name: 'Graph Org', nameLower: 'graph org', slug: 'graph-org' });
        otherOrg = await Organization.create({ name: 'Foreign Org', nameLower: 'foreign org', slug: 'foreign-org' });
        user = await User.create({
            name: 'Lead User',
            email: 'lead@veriflow.test',
            password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'ADMIN' }],
        });
        assignee = await User.create({
            name: 'Assignee User',
            email: 'assignee@veriflow.test',
            password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'EMPLOYEE' }],
        });
        project = await Project.create({
            orgId: org._id,
            key: 'TF',
            name: 'TaskFlow',
            createdBy: user._id,
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('rejects self-dependency, cycles, and cross-org blockers with 409/404', async () => {
        const t1 = await Task.create({
            orgId: org._id, projectId: project._id, number: 1, title: 'T1', reporterId: user._id, order: 'a0',
        });
        const t2 = await Task.create({
            orgId: org._id, projectId: project._id, number: 2, title: 'T2', reporterId: user._id, order: 'a1',
        });
        const foreignProject = await Project.create({
            orgId: otherOrg._id, key: 'FOR', name: 'Foreign', createdBy: user._id,
        });
        const tForeign = await Task.create({
            orgId: otherOrg._id, projectId: foreignProject._id, number: 1, title: 'Foreign', reporterId: user._id, order: 'a0',
        });

        // Self-dependency -> 409
        await expect(
            addBlocker({ taskId: t1._id.toString(), blockerId: t1._id.toString(), orgId: org._id.toString(), actorId: user._id.toString() })
        ).rejects.toMatchObject({ statusCode: 409 });

        // Foreign org blocker -> 404
        await expect(
            addBlocker({ taskId: t1._id.toString(), blockerId: tForeign._id.toString(), orgId: org._id.toString(), actorId: user._id.toString() })
        ).rejects.toMatchObject({ statusCode: 404 });

        // t1 blocks t2
        await addBlocker({ taskId: t2._id.toString(), blockerId: t1._id.toString(), orgId: org._id.toString(), actorId: user._id.toString() });

        // Adding t2 as blocker of t1 creates cycle -> 409
        await expect(
            addBlocker({ taskId: t1._id.toString(), blockerId: t2._id.toString(), orgId: org._id.toString(), actorId: user._id.toString() })
        ).rejects.toMatchObject({ statusCode: 409 });

        const enriched = await enrichTasksWithBlockState([await Task.findById(t2._id).lean()], org._id.toString());
        expect(enriched[0].isBlocked).toBe(true);
        expect(typeof enriched[0].blockedForHours).toBe('number');

        const graph = await getProjectBlockerGraph(project._id.toString(), org._id.toString());
        expect(graph.rootCauses.map((r) => r.number)).toEqual([1]);
        expect(graph.chains[0].impactedCount).toBe(1);

        // Removing blocker clears isBlocked
        await removeBlocker({ taskId: t2._id.toString(), blockerId: t1._id.toString(), orgId: org._id.toString(), actorId: user._id.toString() });
        const afterRemove = await enrichTasksWithBlockState([await Task.findById(t2._id).lean()], org._id.toString());
        expect(afterRemove[0].isBlocked).toBe(false);
    });

    test('notifies assignee when the last blocker reaches done/canceled', async () => {
        const b1 = await Task.create({
            orgId: org._id, projectId: project._id, number: 10, title: 'Blocker 1', status: 'in_review', reporterId: user._id, order: 'a0',
        });
        const b2 = await Task.create({
            orgId: org._id, projectId: project._id, number: 11, title: 'Blocker 2', status: 'in_review', reporterId: user._id, order: 'a1',
        });
        const target = await Task.create({
            orgId: org._id, projectId: project._id, number: 142, title: 'Downstream Task', status: 'todo',
            assigneeId: assignee._id, reporterId: user._id, order: 'a2',
            blockedBy: [b1._id, b2._id],
        });

        // Finish first blocker: still blocked by b2 -> no unblock notification yet
        await moveTask({
            taskId: b1._id.toString(), orgId: org._id.toString(), actorId: user._id.toString(),
            toStatus: 'done', expectedVersion: 1,
        });
        let notifs = await Notification.find({ userId: assignee._id, orgId: org._id });
        expect(notifs.length).toBe(0);

        // Finish last blocker b2 -> TF-142 is unblocked!
        await moveTask({
            taskId: b2._id.toString(), orgId: org._id.toString(), actorId: user._id.toString(),
            toStatus: 'canceled', expectedVersion: 1,
        });
        notifs = await Notification.find({ userId: assignee._id, orgId: org._id });
        expect(notifs.length).toBe(1);
        expect(notifs[0].message).toContain('TF-142 is unblocked');
    });
});
