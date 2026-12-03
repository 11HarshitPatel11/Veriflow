const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const AuditLog = require('../src/modules/audit/audit.model');

const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');
const {
    ALLOWED_TASK_TRANSITIONS,
    isTransitionAllowed,
    moveTask,
} = require('../dist/modules/task/task.service');

describe('TaskFlow STEP 3: State Machine & Atomic Move', () => {
    let org;
    let user;
    let project;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        org = await Organization.create({ name: 'SM Org', nameLower: 'sm org', slug: 'sm-org' });
        user = await User.create({
            name: 'SM User',
            email: 'sm@veriflow.test',
            password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'ADMIN' }],
        });
        project = await Project.create({
            orgId: org._id,
            key: 'SM',
            name: 'State Machine',
            createdBy: user._id,
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('ALLOWED_TASK_TRANSITIONS enforces exact state graph', () => {
        expect(isTransitionAllowed('backlog', 'todo')).toBe(true);
        expect(isTransitionAllowed('todo', 'backlog')).toBe(true);
        expect(isTransitionAllowed('todo', 'in_progress')).toBe(true);
        expect(isTransitionAllowed('in_progress', 'todo')).toBe(true);
        expect(isTransitionAllowed('in_progress', 'in_review')).toBe(true);
        expect(isTransitionAllowed('in_review', 'in_progress')).toBe(true);
        expect(isTransitionAllowed('in_review', 'done')).toBe(true);
        expect(isTransitionAllowed('done', 'in_progress')).toBe(true);
        expect(isTransitionAllowed('backlog', 'canceled')).toBe(true);
        expect(isTransitionAllowed('done', 'canceled')).toBe(true);

        // Illegal transitions
        expect(isTransitionAllowed('backlog', 'done')).toBe(false);
        expect(isTransitionAllowed('backlog', 'in_progress')).toBe(false);
        expect(isTransitionAllowed('todo', 'done')).toBe(false);
        expect(isTransitionAllowed('done', 'todo')).toBe(false);
        expect(isTransitionAllowed('canceled', 'todo')).toBe(false);
        expect(ALLOWED_TASK_TRANSITIONS).toBeDefined();
    });

    test('sets startedAt and completedAt on valid transitions and rejects illegal transition with 400', async () => {
        const task = await Task.create({
            orgId: org._id,
            projectId: project._id,
            number: 1,
            title: 'State check',
            status: 'backlog',
            reporterId: user._id,
            order: 'aV',
            version: 1,
        });

        // Illegal: backlog -> done (400)
        await expect(
            moveTask({
                taskId: task._id.toString(),
                orgId: org._id.toString(),
                actorId: user._id.toString(),
                toStatus: 'done',
                expectedVersion: 1,
            })
        ).rejects.toMatchObject({ statusCode: 400 });

        // backlog -> todo -> in_progress -> in_review -> done
        const t1 = await moveTask({
            taskId: task._id.toString(),
            orgId: org._id.toString(),
            actorId: user._id.toString(),
            toStatus: 'todo',
            expectedVersion: 1,
        });
        expect(t1.version).toBe(2);
        expect(t1.startedAt).toBeNull();

        const t2 = await moveTask({
            taskId: task._id.toString(),
            orgId: org._id.toString(),
            actorId: user._id.toString(),
            toStatus: 'in_progress',
            expectedVersion: 2,
        });
        expect(t2.startedAt).toBeInstanceOf(Date);
        expect(t2.completedAt).toBeNull();

        const t3 = await moveTask({
            taskId: task._id.toString(),
            orgId: org._id.toString(),
            actorId: user._id.toString(),
            toStatus: 'in_review',
            expectedVersion: 3,
        });
        const t4 = await moveTask({
            taskId: task._id.toString(),
            orgId: org._id.toString(),
            actorId: user._id.toString(),
            toStatus: 'done',
            expectedVersion: 4,
        });
        expect(t4.completedAt).toBeInstanceOf(Date);

        // Reopen done -> in_progress clears completedAt
        const t5 = await moveTask({
            taskId: task._id.toString(),
            orgId: org._id.toString(),
            actorId: user._id.toString(),
            toStatus: 'in_progress',
            expectedVersion: 5,
        });
        expect(t5.completedAt).toBeNull();
    });

    test('stale expectedVersion returns 409 with currentTask', async () => {
        const task = await Task.create({
            orgId: org._id,
            projectId: project._id,
            number: 2,
            title: 'Stale version',
            status: 'backlog',
            reporterId: user._id,
            order: 'aV',
            version: 3,
        });

        let caught;
        try {
            await moveTask({
                taskId: task._id.toString(),
                orgId: org._id.toString(),
                actorId: user._id.toString(),
                toStatus: 'todo',
                expectedVersion: 1,
            });
        } catch (err) {
            caught = err;
        }
        expect(caught).toBeDefined();
        expect(caught.statusCode).toBe(409);
        expect(caught.details?.currentTask?.version).toBe(3);
    });

    test('10 concurrent moves of the same task: exactly one wins and only one audit entry is written', async () => {
        const task = await Task.create({
            orgId: org._id,
            projectId: project._id,
            number: 3,
            title: 'Concurrent move',
            status: 'backlog',
            reporterId: user._id,
            order: 'aV',
            version: 1,
        });

        const settled = await Promise.allSettled(
            Array.from({ length: 10 }, () =>
                moveTask({
                    taskId: task._id.toString(),
                    orgId: org._id.toString(),
                    actorId: user._id.toString(),
                    toStatus: 'todo',
                    expectedVersion: 1,
                })
            )
        );

        const fulfilled = settled.filter((r) => r.status === 'fulfilled');
        const rejected = settled.filter((r) => r.status === 'rejected');
        expect(fulfilled.length).toBe(1);
        expect(rejected.length).toBe(9);
        rejected.forEach((r) => expect(r.reason.statusCode).toBe(409));

        const audits = await AuditLog.find({ orgId: org._id, entityType: 'TASK', entityId: task._id });
        expect(audits.length).toBe(1);
    });
});
