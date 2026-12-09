const logger = require('../utils/logger');
const {
    processDailyReminders,
    scheduleDailyReminderJob,
    createReminderWorker
} = require('../queues/reminder.queue');
const emailQueueModule = require('../queues/email.queue');
const { processEmailJob } = require('../services/email.service');

/**
 * Initializes reminder & email background routines.
 * Uses BullMQ repeatable job when Redis is available, or runs workers inline when WORKER_INLINE=true.
 */
const initCronJobs = async () => {
    logger.info('🕒 Initializing Background Reminder Jobs via BullMQ...');

    // Register 09:00 AM repeatable job in BullMQ
    await scheduleDailyReminderJob();

    // If WORKER_INLINE is enabled (e.g. single-process dev or free-tier deploy), spawn workers inline
    if (process.env.WORKER_INLINE === 'true') {
        logger.info('[Worker] Starting inline BullMQ reminder worker (WORKER_INLINE=true)...');
        createReminderWorker();
        logger.info('[Worker] Starting inline BullMQ email worker (WORKER_INLINE=true)...');
        emailQueueModule.createEmailWorker(processEmailJob);
    }
};

module.exports = {
    initCronJobs,
    processDailyReminders
};
