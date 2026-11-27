require('dotenv').config();
const connectDB = require('./config/db');
const logger = require('./utils/logger');
const { createEmailWorker, closeQueue } = require('./queues/email.queue');
const { dispatchEmail } = require('./services/email.service');

logger.info('[Worker] Initializing ORBIT background worker process...');

connectDB().then(() => {
    logger.info('[Worker] MongoDB connection established');

    const worker = createEmailWorker(async (job) => {
        logger.info(`[Worker] Processing job ${job.id} (name: ${job.name}) for ${job.data.to}`);
        return await dispatchEmail(job.data);
    });

    if (worker) {
        logger.info('[Worker] BullMQ email worker listening for jobs');
    } else {
        logger.warn('[Worker] BullMQ worker could not be started (check Redis connection)');
    }

    const shutdown = async (signal) => {
        logger.info(`[Worker] Received ${signal}. Shutting down gracefully...`);
        await closeQueue();
        process.exit(0);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
}).catch((err) => {
    logger.error(`[Worker] Fatal startup error: ${err.message}`);
    process.exit(1);
});
