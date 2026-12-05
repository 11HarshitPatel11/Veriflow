process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Workflow = require('../src/modules/workflow/workflow.model');
const Notification = require('../src/modules/notification/notification.model');
const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');
const { NotificationPreference } = require('../dist/modules/notification/notificationPreference.model');
const {
    DigestLog,
    processAutoDigests,
    renderDigestEmailHtml,
} = require('../dist/modules/notification/digest.service');

describe('Smart Notifications STEP 5: Auto Digest Job, HTML Template & Idempotency', () => {
    let org;
    let userEnabled;
    let userDisabled;
    let userEmpty;
    let project;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        org = await Organization.create({ name: 'Digest Org', nameLower: 'digest org', slug: 'digest-org' });
        userEnabled = await User.create({
            name: 'Dana', email: 'dana@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'MANAGER' }],
        });
        userDisabled = await User.create({
            name: 'Eli', email: 'eli@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'EMPLOYEE' }],
        });
        userEmpty = await User.create({
            name: 'Fay', email: 'fay@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'EMPLOYEE' }],
        });

        await NotificationPreference.create({
            userId: userEnabled._id, orgId: org._id, timezone: 'UTC', emailEnabled: true,
        });
        await NotificationPreference.create({
            userId: userDisabled._id, orgId: org._id, timezone: 'UTC', emailEnabled: false,
        });
        await NotificationPreference.create({
            userId: userEmpty._id, orgId: org._id, timezone: 'UTC', emailEnabled: true,
        });

        project = await Project.create({
            orgId: org._id, key: 'DIG', name: 'Digest Proj', createdBy: userEnabled._id,
        });

        // Seed tasks: 1 completed this week, 1 overdue, 1 health-critical (<70)
        await Task.create({
            orgId: org._id, projectId: project._id, number: 1, title: 'Shipped API',
            status: 'done', completedAt: new Date(), assigneeId: userEnabled._id,
            reporterId: userEnabled._id, order: 'a0',
        });
        await Task.create({
            orgId: org._id, projectId: project._id, number: 2, title: 'Overdue Task',
            status: 'in_progress', dueDate: new Date(Date.now() - 86_400_000),
            assigneeId: userEnabled._id, reporterId: userEnabled._id, order: 'a1',
            healthScore: { score: 65, reasons: ['Past due date'], computedAt: new Date() },
        });

        // Seed pending approval matching MANAGER role
        await Workflow.create({
            orgId: org._id, title: 'Budget Signoff', description: 'Approve Q4 budget',
            type: 'APPROVAL', status: 'SUBMITTED', createdBy: userEmpty._id,
            approvalSteps: [{ level: 1, role: 'MANAGER', status: 'PENDING' }],
        });

        // Seed low-priority notifications for userEnabled and userDisabled (none for userEmpty)
        await Notification.create({
            userId: userEnabled._id, orgId: org._id, type: 'INFO',
            priority: 'low', channel: 'email', deliveredAt: null,
            message: 'Health score dropped on DIG-2',
        });
        await Notification.create({
            userId: userDisabled._id, orgId: org._id, type: 'INFO',
            priority: 'low', channel: 'email', deliveredAt: null,
            message: 'Health score dropped on DIG-2',
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('collects items, generates themed HTML, skips emailEnabled=false & empty users, and is idempotent', async () => {
        const now0700Utc = new Date('2026-12-05T07:05:00.000Z');
        const sentEmails = [];

        const firstRun = await processAutoDigests({
            now: now0700Utc,
            sendDigestEmail: async (payload) => sentEmails.push(payload),
        });

        expect(firstRun.digestsSent).toBe(1);
        expect(sentEmails).toHaveLength(1);
        expect(sentEmails[0].to).toBe('dana@veriflow.test');
        expect(sentEmails[0].subject).toMatch(/^Veriflow weekly digest — \d+ items need attention$/);
        expect(sentEmails[0].html).toContain('#121826');
        expect(sentEmails[0].html).toContain('#2A66FF');
        expect(sentEmails[0].html).toContain('#FF7A6B');
        expect(sentEmails[0].html).toContain('Overdue Task');
        expect(sentEmails[0].html).toContain('Budget Signoff');

        const logs = await DigestLog.find({ orgId: org._id }).lean();
        expect(logs).toHaveLength(1);
        expect(logs[0].userId.toString()).toBe(userEnabled._id.toString());
        expect(logs[0].itemCount).toBeGreaterThanOrEqual(3);

        // Second run same day -> idempotent, 0 emails sent
        const secondRun = await processAutoDigests({
            now: now0700Utc,
            sendDigestEmail: async (payload) => sentEmails.push(payload),
        });
        expect(secondRun.digestsSent).toBe(0);
        expect(sentEmails).toHaveLength(1);
    });

    test('renderDigestEmailHtml includes all Veriflow colour tokens', () => {
        const html = renderDigestEmailHtml({
            userName: 'Dana',
            completedCount: 1,
            overdueTasks: [{ key: 'DIG-2', title: 'Overdue Task' }],
            blockedTasks: [],
            criticalHealthTasks: [{ key: 'DIG-2', title: 'Overdue Task', score: 65 }],
            pendingApprovals: [{ title: 'Budget Signoff' }],
            lowPriorityCount: 1,
            appUrl: 'http://localhost:5173',
        });
        expect(html).toContain('#121826');
        expect(html).toContain('#2A66FF');
        expect(html).toContain('#FF7A6B');
    });
});
