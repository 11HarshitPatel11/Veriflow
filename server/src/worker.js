require('dotenv').config();
const connectDB = require('./config/db');
const logger = require('./utils/logger');
const { createEmailWorker, closeQueue: closeEmailQueue } = require('./queues/email.queue');
const { createReminderWorker, scheduleDailyReminderJob, closeReminderQueue } = require('./queues/reminder.queue');
const { dispatchEmail } = require('./services/email.service');

logger.info('[Worker] Initializing Veriflow background worker process...');

connectDB().then(async () => {
    logger.info('[Worker] MongoDB connection established');

    // 1. Email queue worker
    const emailWorker = createEmailWorker(async (job) => {
        logger.info(`[Worker] Processing email job ${job.id} for ${job.data.to}`);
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

    const shutdown = async (signal) => {
        logger.info(`[Worker] Received ${signal}. Shutting down gracefully...`);
        await closeEmailQueue();
        await closeReminderQueue();
        process.exit(0);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
}).catch((err) => {
    logger.error(`[Worker] Fatal startup error: ${err.message}`);
    process.exit(1);
});
