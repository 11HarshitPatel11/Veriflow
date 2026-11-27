const logger = require('../utils/logger');
const {
    processDailyReminders,
    scheduleDailyReminderJob,
    createReminderWorker
} = require('../queues/reminder.queue');

/**
 * Initializes reminder background routine.
 * Uses BullMQ repeatable job when Redis is available, or runs inline when WORKER_INLINE=true.
 */
const initCronJobs = async () => {
    logger.info('🕒 Initializing Background Reminder Jobs via BullMQ...');

    // Register 09:00 AM repeatable job in BullMQ
    await scheduleDailyReminderJob();

    // If WORKER_INLINE is enabled (e.g. single-process dev), spawn the worker inline
    if (process.env.WORKER_INLINE === 'true') {
        logger.info('[Worker] Starting inline BullMQ reminder worker (WORKER_INLINE=true)...');
        createReminderWorker();
    }
};

module.exports = {
    initCronJobs,
    processDailyReminders
};
