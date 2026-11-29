const { Queue, Worker } = require('bullmq');
const logger = require('../utils/logger');
const Workflow = require('../modules/workflow/workflow.model');
const User = require('../modules/auth/user.model');
const Notification = require('../modules/notification/notification.model');
const { sendApprovalRequestEmail } = require('../services/email.service');
const { WorkflowStates } = require('../modules/workflow/workflow.engine');

const QUEUE_NAME = 'veriflow-reminders';
let reminderQueue = null;
let reminderWorker = null;

const getRedisConnectionOptions = () => {
    if (process.env.NODE_ENV === 'test' && !process.env.TEST_REDIS) {
        return null;
    }

    const redisUrl = process.env.REDIS_URL;
    if (redisUrl) {
        const Redis = require('ioredis');
        return new Redis(redisUrl, {
            maxRetriesPerRequest: null,
            enableReadyCheck: false
        });
    }

    if (process.env.REDIS_HOST || process.env.NODE_ENV === 'production') {
        const Redis = require('ioredis');
        return new Redis({
            host: process.env.REDIS_HOST || '127.0.0.1',
            port: parseInt(process.env.REDIS_PORT || '6379', 10),
            maxRetriesPerRequest: null,
            enableReadyCheck: false
        });
    }

    return null;
};

/**
 * Core reminder processing logic with batched queries to prevent N+1 queries.
 * Exported directly for unit testing.
 */
const processDailyReminders = async () => {
    logger.info('[Reminders] Running daily pending approvals reminder job...');
    const result = {
        workflowsScanned: 0,
        groupsProcessed: 0,
        notificationsCreated: 0,
        emailsSent: 0
    };

    try {
        const workflows = await Workflow.find({ status: WorkflowStates.APPROVAL.SUBMITTED });
        result.workflowsScanned = workflows.length;
        if (!workflows.length) {
            logger.info('[Reminders] No pending approval workflows found.');
            return result;
        }

        // Group workflows by orgId and pending role to eliminate N+1 queries
        const groupMap = new Map();
        for (const workflow of workflows) {
            const pendingStep = workflow.approvalSteps.find(step => step.status === 'PENDING');
            if (pendingStep) {
                const key = `${workflow.orgId.toString()}:${pendingStep.role}`;
                if (!groupMap.has(key)) {
                    groupMap.set(key, { orgId: workflow.orgId, role: pendingStep.role, workflows: [] });
                }
                groupMap.get(key).workflows.push({ workflow, level: pendingStep.level });
            }
        }

        result.groupsProcessed = groupMap.size;

        // Batch query users per unique orgId and role group
        for (const group of groupMap.values()) {
            const users = await User.find({
                'organizations.orgId': group.orgId,
                'organizations.role': { $in: [group.role, 'ADMIN'] }
            }).populate('delegatedTo');

            const recipients = [];
            users.forEach(u => {
                recipients.push(u);
                if (u.delegationActive && u.delegatedTo) {
                    recipients.push(u.delegatedTo);
                }
            });

            // Batch create notifications and trigger reminder emails
            for (const item of group.workflows) {
                const notifications = recipients.map(u => ({
                    userId: u._id,
                    orgId: group.orgId,
                    message: `Reminder: You have a pending approval request: ${item.workflow.title}`,
                    type: 'ACTION_REQUIRED',
                    link: `/workflows/${item.workflow._id}`
                }));

                if (notifications.length > 0) {
                    await Notification.insertMany(notifications).catch(e => logger.error(`[Reminders] Batch notification error: ${e.message}`));
                    result.notificationsCreated += notifications.length;
                }

                for (const u of recipients) {
                    await sendApprovalRequestEmail(u.email, u, item.workflow, item.level)
                        .catch(e => logger.error(`[Reminders] Batch approval email error: ${e.message}`));
                    result.emailsSent += 1;
                }
            }
        }

        logger.info(`[Reminders] Completed successfully: ${result.notificationsCreated} notifications, ${result.emailsSent} emails sent.`);
        return result;
    } catch (error) {
        logger.error(`[Reminders] Job failed: ${error.message}`);
        throw error;
    }
};

const getReminderQueue = () => {
    if (process.env.NODE_ENV === 'test' && !process.env.TEST_REDIS) {
        return null;
    }
    if (reminderQueue) return reminderQueue;

    const connection = getRedisConnectionOptions();
    if (!connection) {
        return null;
    }

    try {
        reminderQueue = new Queue(QUEUE_NAME, {
            connection,
            defaultJobOptions: {
                attempts: 3,
                backoff: { type: 'exponential', delay: 5000 },
                removeOnComplete: true,
                removeOnFail: { age: 24 * 3600 }
            }
        });

        reminderQueue.on('error', (err) => {
            logger.warn(`[BullMQ:ReminderQueue] Queue error: ${err.message}`);
        });

        logger.info('[BullMQ:ReminderQueue] Reminder queue initialized');
        return reminderQueue;
    } catch (err) {
        logger.warn(`[BullMQ:ReminderQueue] Failed to initialize queue: ${err.message}`);
        return null;
    }
};

/**
 * Registers daily repeatable job at 09:00 AM in BullMQ
 */
const scheduleDailyReminderJob = async () => {
    const queue = getReminderQueue();
    if (!queue) {
        logger.info('[Reminders] Queue not configured. Repeatable job registration skipped.');
        return null;
    }

    try {
        const job = await queue.add(
            'daily-pending-reminders',
            {},
            {
                repeat: {
                    pattern: '0 9 * * *' // 09:00 AM daily
                },
                jobId: 'daily-pending-reminders-job'
            }
        );
        logger.info('[BullMQ:ReminderQueue] Daily 09:00 AM reminder job registered in BullMQ');
        return job;
    } catch (err) {
        logger.warn(`[BullMQ:ReminderQueue] Failed to register repeatable job: ${err.message}`);
        return null;
    }
};

const createReminderWorker = () => {
    if (reminderWorker) return reminderWorker;

    const connection = getRedisConnectionOptions();
    if (!connection) {
        logger.warn('[BullMQ:ReminderWorker] Redis connection not configured. Worker not started.');
        return null;
    }

    try {
        reminderWorker = new Worker(QUEUE_NAME, async (job) => {
            logger.info(`[BullMQ:ReminderWorker] Executing repeatable reminder job ${job.id}`);
            return await processDailyReminders();
        }, {
            connection,
            concurrency: 1
        });

        reminderWorker.on('completed', (job) => {
            logger.info(`[BullMQ:ReminderWorker] Job ${job.id} completed successfully`);
        });

        reminderWorker.on('failed', (job, err) => {
            logger.error(`[BullMQ:ReminderWorker] Job ${job?.id} failed: ${err.message}`);
        });

        logger.info('[BullMQ:ReminderWorker] Reminder worker initialized');
        return reminderWorker;
    } catch (err) {
        logger.warn(`[BullMQ:ReminderWorker] Failed to initialize worker: ${err.message}`);
        return null;
    }
};

const closeReminderQueue = async () => {
    if (reminderQueue) {
        await reminderQueue.close();
        reminderQueue = null;
    }
    if (reminderWorker) {
        await reminderWorker.close();
        reminderWorker = null;
    }
};

module.exports = {
    QUEUE_NAME,
    processDailyReminders,
    getReminderQueue,
    scheduleDailyReminderJob,
    createReminderWorker,
    closeReminderQueue
};
