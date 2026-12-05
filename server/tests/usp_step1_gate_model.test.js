const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Workflow = require('../src/modules/workflow/workflow.model');
const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');
const { moveTask } = require('../dist/modules/task/task.service');

describe('USP STEP 1: Approval Gate Data Model & moveTask Enforcement', () => {
    let org;
    let user;
    let project;
    let submittedWf;
    let rejectedWf;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        org = await Organization.create({ name: 'Gate Org', nameLower: 'gate org', slug: 'gate-org' });
        user = await User.create({
            name: 'Gate Admin', email: 'gate@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'ADMIN' }],
        });
        project = await Project.create({
            orgId: org._id, key: 'GAT', name: 'Gate Project', createdBy: user._id,
        });
        submittedWf = await Workflow.create({
            orgId: org._id,
            type: 'APPROVAL',
            title: 'Production Deploy Sign-off',
            description: 'Needs manager sign-off',
            status: 'SUBMITTED',
            createdBy: user._id,
            approvalSteps: [{ level: 1, role: 'MANAGER', status: 'PENDING' }],
        });
        rejectedWf = await Workflow.create({
            orgId: org._id,
            type: 'APPROVAL',
            title: 'Rejected Budget',
            description: 'Rejected',
            status: 'REJECTED',
            createdBy: user._id,
            approvalSteps: [{ level: 1, role: 'FINANCE', status: 'REJECTED' }],
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('gated unresolved task blocks in_review -> done with 409 GATE_BLOCKED; stale version still returns 409 VERSION_CONFLICT', async () => {
        const task = await Task.create({
            orgId: org._id,
            projectId: project._id,
            number: 1,
            title: 'Deploy v2',
            status: 'in_review',
            reporterId: user._id,
            order: 'a0',
            version: 2,
            gate: {
                workflowId: submittedWf._id,
                requiredStatus: 'APPROVED',
                openedAt: new Date(),
            },
        });

        // Stale version checked BEFORE gate check
        await expect(
            moveTask({
                taskId: task._id.toString(),
                orgId: org._id.toString(),
                actorId: user._id.toString(),
                toStatus: 'done',
                expectedVersion: 1,
            })
        ).rejects.toMatchObject({ statusCode: 409, code: 'VERSION_CONFLICT' });

        // Correct version -> blocked by unresolved gate
        await expect(
            moveTask({
                taskId: task._id.toString(),
                orgId: org._id.toString(),
                actorId: user._id.toString(),
                toStatus: 'done',
                expectedVersion: 2,
            })
        ).rejects.toMatchObject({
            statusCode: 409,
            code: 'GATE_BLOCKED',
            details: expect.objectContaining({
                workflowId: submittedWf._id.toString(),
                workflowTitle: 'Production Deploy Sign-off',
                currentWorkflowStatus: 'SUBMITTED',
            }),
        });
    });

    test('resolved gate, rejected workflow gate, and non-gated task can move to done freely', async () => {
        const resolvedTask = await Task.create({
            orgId: org._id, projectId: project._id, number: 2, title: 'Resolved',
            status: 'in_review', reporterId: user._id, order: 'a1',
            gate: {
                workflowId: submittedWf._id,
                requiredStatus: 'APPROVED',
                openedAt: new Date(),
                resolvedAt: new Date(),
                resolvedBy: user._id,
                resolutionReason: 'APPROVED',
            },
        });
        const moved1 = await moveTask({
            taskId: resolvedTask._id.toString(), orgId: org._id.toString(), actorId: user._id.toString(),
            toStatus: 'done', expectedVersion: 1,
        });
        expect(moved1.status).toBe('done');

        const rejectedGateTask = await Task.create({
            orgId: org._id, projectId: project._id, number: 3, title: 'Rejected Gate',
            status: 'in_review', reporterId: user._id, order: 'a2',
            gate: {
                workflowId: rejectedWf._id,
                requiredStatus: 'APPROVED',
                openedAt: new Date(),
            },
        });
        const moved2 = await moveTask({
            taskId: rejectedGateTask._id.toString(), orgId: org._id.toString(), actorId: user._id.toString(),
            toStatus: 'done', expectedVersion: 1,
        });
        expect(moved2.status).toBe('done');

        const plainTask = await Task.create({
            orgId: org._id, projectId: project._id, number: 4, title: 'Plain',
            status: 'in_review', reporterId: user._id, order: 'a3',
        });
        const moved3 = await moveTask({
            taskId: plainTask._id.toString(), orgId: org._id.toString(), actorId: user._id.toString(),
            toStatus: 'done', expectedVersion: 1,
        });
        expect(moved3.status).toBe('done');
    });
});
