const { processDailyReminders, QUEUE_NAME } = require('../src/queues/reminder.queue');
const { connectDB, clearDB, closeDB, setupTestContext, createUser } = require('./helpers');
const Workflow = require('../src/modules/workflow/workflow.model');
const Notification = require('../src/modules/notification/notification.model');
const { WorkflowStates } = require('../src/modules/workflow/workflow.engine');

describe('BullMQ Reminder Processor (Step 3)', () => {
    let ctx;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        ctx = await setupTestContext('ReminderOrg');
    });

    afterAll(async () => {
        await closeDB();
    });

    test('Queue name is veriflow-reminders', () => {
        expect(QUEUE_NAME).toBe('veriflow-reminders');
    });

    test('returns 0 when no submitted workflows are pending', async () => {
        const result = await processDailyReminders();
        expect(result.workflowsScanned).toBe(0);
        expect(result.notificationsCreated).toBe(0);
        expect(result.emailsSent).toBe(0);
    });

    test('processes pending workflows, batches queries, creates notifications and triggers reminder emails', async () => {
        // Create an approver user with MANAGER role
        const managerUser = await createUser({
            name: 'Manager Approver',
            email: 'manager_approver@orbit.test',
            orgId: ctx.org._id,
            role: 'MANAGER'
        });

        // Create a submitted workflow waiting for MANAGER approval
        const workflow = await Workflow.create({
            title: 'Q4 Budget Request',
            description: 'Approval needed for infrastructure expansion',
            type: 'APPROVAL',
            status: WorkflowStates.APPROVAL.SUBMITTED,
            orgId: ctx.org._id,
            createdBy: ctx.user._id,
            approvalSteps: [
                {
                    level: 1,
                    role: 'MANAGER',
                    status: 'PENDING'
                }
            ]
        });

        const result = await processDailyReminders();

        expect(result.workflowsScanned).toBe(1);
        expect(result.groupsProcessed).toBe(1);
        expect(result.notificationsCreated).toBeGreaterThanOrEqual(1);
        expect(result.emailsSent).toBeGreaterThanOrEqual(1);

        // Verify notification persisted in database
        const notifications = await Notification.find({ orgId: ctx.org._id });
        expect(notifications.length).toBeGreaterThanOrEqual(1);
        expect(notifications[0].message).toContain('Q4 Budget Request');
        expect(notifications[0].type).toBe('ACTION_REQUIRED');
    });

    test('node-cron is not imported anywhere in src', () => {
        const fs = require('fs');
        const path = require('path');

        const scanDir = (dir) => {
            const files = fs.readdirSync(dir);
            for (const file of files) {
                const fullPath = path.join(dir, file);
                const stat = fs.statSync(fullPath);
                if (stat.isDirectory()) {
                    scanDir(fullPath);
                } else if (file.endsWith('.js')) {
                    const content = fs.readFileSync(fullPath, 'utf8');
                    expect(content).not.toContain("require('node-cron')");
                    expect(content).not.toContain('require("node-cron")');
                }
            }
        };

        scanDir(path.join(__dirname, '../src'));
    });
});
