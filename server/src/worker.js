require('dotenv').config();
const connectDB = require('./config/db');
const logger = require('./utils/logger');
const { createEmailWorker, closeQueue: closeEmailQueue } = require('./queues/email.queue');
const { createReminderWorker, scheduleDailyReminderJob, closeReminderQueue } = require('./queues/reminder.queue');
const healthScoreModulePath = '../dist/modules/task/healthScore.service';
const { initHealthScoreJob, closeHealthScoreJob } = require(healthScoreModulePath);
const digestModulePath = '../dist/modules/notification/digest.service';
const { initDigestJob, closeDigestJob } = require(digestModulePath);
const {
    dispatchEmail,
    sendApprovalRequestEmail,
    sendApprovalConfirmedEmail,
} = require('./services/email.service');

logger.info('[Worker] Initializing Veriflow background worker process...');

connectDB().then(async () => {
    logger.info('[Worker] MongoDB connection established');

    // 1. Email queue worker
    const emailWorker = createEmailWorker(async (job) => {
        logger.info(`[Worker] Processing email job ${job.id} (${job.name}) for ${job.data.to}`);
        if (job.data.workflow && job.data.action) {
            return await sendApprovalConfirmedEmail(
                job.data.to,
                job.data.user,
                job.data.workflow,
                job.data.action
            );
        }
        if (job.data.workflow && job.data.level) {
            return await sendApprovalRequestEmail(
                job.data.to,
                job.data.user,
                job.data.workflow,
                job.data.level
            );
        }
        return await dispatchEmail(job.data);
    });

    if (emailWorker) {
        logger.info('[Worker] BullMQ email worker listening for jobs');
    }

    // 2. Reminder queue worker & repeatable schedule
    const reminderWorker = createReminderWorker();
    if (reminderWorker) {
        logger.info('[Worker] BullMQ reminder worker listening for jobs');
        await scheduleDailyReminderJob();
    }

    // 3. Task Health Score nightly worker & repeatable schedule
    if (await initHealthScoreJob()) {
        logger.info('[Worker] BullMQ task health score worker scheduled (02:00 UTC)');
    }

    // 4. Auto Digest hourly worker & repeatable schedule (07:00 user-local time)
    if (await initDigestJob()) {
        logger.info('[Worker] BullMQ auto digest worker scheduled (07:00 user-local)');
    }

    const shutdown = async (signal) => {
        logger.info(`[Worker] Received ${signal}. Shutting down gracefully...`);
        await closeEmailQueue();
        await closeReminderQueue();
        await closeHealthScoreJob();
        await closeDigestJob();
        process.exit(0);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
}).catch((err) => {
    logger.error(`[Worker] Fatal startup error: ${err.message}`);
    process.exit(1);
});
