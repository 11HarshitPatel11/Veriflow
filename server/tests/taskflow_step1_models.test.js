const mongoose = require('mongoose');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');

const { Project, allocateNextTaskNumber } = require('../dist/modules/project/project.model');
const { Task, TASK_STATUSES, TASK_PRIORITIES } = require('../dist/modules/task/task.model');

describe('TaskFlow STEP 1: Project & Task Models + Atomic Counters', () => {
    let orgA;
    let orgB;
    let user;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        orgA = await Organization.create({ name: 'Org Alpha', nameLower: 'org alpha', slug: 'org-alpha' });
        orgB = await Organization.create({ name: 'Org Beta', nameLower: 'org beta', slug: 'org-beta' });
        user = await User.create({
            name: 'Model Tester',
            email: 'tester@veriflow.test',
            password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'ADMIN' }],
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('Project enforces 2-5 uppercase key unique per org, but allows same key across orgs', async () => {
        await Project.init();
        const p1 = await Project.create({
            orgId: orgA._id,
            key: 'TF',
            name: 'TaskFlow Core',
            createdBy: user._id,
        });
        expect(p1.key).toBe('TF');
        expect(p1.status).toBe('active');
        expect(p1.taskCounter).toBe(0);

        // Same key in Org B succeeds
        const p2 = await Project.create({
            orgId: orgB._id,
            key: 'TF',
            name: 'TaskFlow Beta',
            createdBy: user._id,
        });
        expect(p2.key).toBe('TF');

        // Duplicate key in Org A fails
        await expect(
            Project.create({ orgId: orgA._id, key: 'TF', name: 'Dup', createdBy: user._id })
        ).rejects.toThrow();

        // Invalid key (lowercase / too long / digits) fails
        await expect(
            Project.create({ orgId: orgA._id, key: 'tf1', name: 'Bad', createdBy: user._id })
        ).rejects.toThrow();
        await expect(
            Project.create({ orgId: orgA._id, key: 'ABCDEF', name: 'TooLong', createdBy: user._id })
        ).rejects.toThrow();
    });

    test('Task enforces fixed statuses, priorities, array limits, orgId, and required indexes', async () => {
        await Task.init();
        expect(TASK_STATUSES).toEqual(['backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled']);
        expect(TASK_PRIORITIES).toEqual(['none', 'low', 'medium', 'high', 'urgent']);

        const project = await Project.create({
            orgId: orgA._id,
            key: 'CORE',
            name: 'Core',
            createdBy: user._id,
        });

        const task = await Task.create({
            orgId: orgA._id,
            projectId: project._id,
            number: 1,
            title: 'Implement models',
            reporterId: user._id,
            order: 'a0',
        });
        expect(task.status).toBe('backlog');
        expect(task.priority).toBe('none');
        expect(task.version).toBe(1);

        // Reject > 10 labels
        await expect(
            Task.create({
                orgId: orgA._id,
                projectId: project._id,
                number: 2,
                title: 'Too many labels',
                reporterId: user._id,
                order: 'a1',
                labels: Array.from({ length: 11 }, (_, i) => `l${i}`),
            })
        ).rejects.toThrow();

        // Reject > 20 blockedBy
        await expect(
            Task.create({
                orgId: orgA._id,
                projectId: project._id,
                number: 3,
                title: 'Too many blockers',
                reporterId: user._id,
                order: 'a2',
                blockedBy: Array.from({ length: 21 }, () => new mongoose.Types.ObjectId()),
            })
        ).rejects.toThrow();

        const indexes = await Task.collection.indexes();
        const indexKeys = indexes.map((idx) => JSON.stringify(idx.key));
        expect(indexKeys).toContain(JSON.stringify({ orgId: 1, projectId: 1, status: 1, order: 1 }));
        expect(indexKeys).toContain(JSON.stringify({ orgId: 1, assigneeId: 1, dueDate: 1 }));
        expect(indexKeys).toContain(JSON.stringify({ orgId: 1, projectId: 1, number: 1 }));
    });

    test('50 concurrent task creates produce 50 unique, gap-free sequential numbers 1..50', async () => {
        await Task.init();
        const project = await Project.create({
            orgId: orgA._id,
            key: 'CONC',
            name: 'Concurrency',
            createdBy: user._id,
        });

        const tasks = await Promise.all(
            Array.from({ length: 50 }, async (_, idx) => {
                const num = await allocateNextTaskNumber(project._id.toString(), orgA._id.toString());
                return Task.create({
                    orgId: orgA._id,
                    projectId: project._id,
                    number: num,
                    title: `Concurrent task ${idx}`,
                    reporterId: user._id,
                    order: `a${idx}`,
                });
            })
        );

        const numbers = tasks.map((t) => t.number).sort((a, b) => a - b);
        expect(numbers).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
        const updatedProject = await Project.findById(project._id);
        expect(updatedProject.taskCounter).toBe(50);
    });

    test('User organization membership defaults capacityHours to 40', () => {
        expect(user.organizations[0].capacityHours).toBe(40);
    });
});
