const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');

const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');
const { createTask } = require('../dist/modules/task/task.service');

describe('QA STEP 3: Task Number Counter Behavior on Success and Failure', () => {
    let org;
    let user;
    let foreignUser;
    let project;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        org = await Organization.create({ name: 'Num Org', nameLower: 'num org', slug: 'num-org' });
        const otherOrg = await Organization.create({ name: 'Other Org', nameLower: 'other org', slug: 'other-org' });
        user = await User.create({
            name: 'Num User', email: 'num@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'ADMIN' }],
        });
        foreignUser = await User.create({
            name: 'Foreign User', email: 'for@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: otherOrg._id, role: 'ADMIN' }],
        });
        project = await Project.create({
            orgId: org._id, key: 'NUM', name: 'Number Project', createdBy: user._id,
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('validation failure before allocation leaves no gap; DB failure after allocation leaves monotonic gap', async () => {
        // 1. Success -> number 1
        const t1 = await createTask({
            projectId: project._id.toString(), orgId: org._id.toString(), actorId: user._id.toString(),
            title: 'First task',
        });
        expect(t1.number).toBe(1);

        // 2. Pre-allocation validation error (foreign assigneeId) -> counter NOT incremented
        await expect(
            createTask({
                projectId: project._id.toString(), orgId: org._id.toString(), actorId: user._id.toString(),
                title: 'Invalid assignee', assigneeId: foreignUser._id.toString(),
            })
        ).rejects.toMatchObject({ statusCode: 400 });

        const projAfterValErr = await Project.findById(project._id).lean();
        expect(projAfterValErr.taskCounter).toBe(1);

        // Next valid create still gets 2 (no gap!)
        const t2 = await createTask({
            projectId: project._id.toString(), orgId: org._id.toString(), actorId: user._id.toString(),
            title: 'Second task',
        });
        expect(t2.number).toBe(2);

        // 3. Post-allocation DB write error -> counter incremented to 3, Task.create fails -> gap at 3
        const spy = jest.spyOn(Task, 'create').mockRejectedValueOnce(new Error('Simulated DB write error'));
        await expect(
            createTask({
                projectId: project._id.toString(), orgId: org._id.toString(), actorId: user._id.toString(),
                title: 'Fails at DB write',
            })
        ).rejects.toThrow('Simulated DB write error');
        spy.mockRestore();

        // Next valid create gets 4 (monotonic & unique, gap at 3)
        const t4 = await createTask({
            projectId: project._id.toString(), orgId: org._id.toString(), actorId: user._id.toString(),
            title: 'Fourth task',
        });
        expect(t4.number).toBe(4);
    });
});
