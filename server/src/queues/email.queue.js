const { Queue, Worker } = require('bullmq');
const logger = require('../utils/logger');

let emailQueue = null;
let emailWorker = null;

const QUEUE_NAME = 'veriflow-emails';

/**
 * BullMQ rejects custom jobIds containing ':'. Replace colons with '-'.
 */
const sanitizeJobId = (jobId) => (typeof jobId === 'string' ? jobId.replace(/:/g, '-') : jobId);

const enqueueEmailJob = async (name, data, opts = {}, queueOverride = null) => {
    const queue = queueOverride || getEmailQueue();
    if (!queue) return null;
    const nextOpts = { ...opts };
    if (nextOpts.jobId) {
        nextOpts.jobId = sanitizeJobId(nextOpts.jobId);
    }
    return queue.add(name, data, nextOpts);
};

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

const getEmailQueue = () => {
    if (process.env.NODE_ENV === 'test' && !process.env.TEST_REDIS) {
        return null;
    }
    if (emailQueue) return emailQueue;

    const connection = getRedisConnectionOptions();
    if (!connection) {
        return null;
    }

    try {
        emailQueue = new Queue(QUEUE_NAME, {
            connection,
            defaultJobOptions: {
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 2000
                },
                removeOnComplete: true, // Completed jobs immediately cleaned up
                removeOnFail: { age: 24 * 3600 } // Failed jobs kept 24 hours for debugging
            }
        });

        emailQueue.on('error', (err) => {
            logger.warn(`[BullMQ:EmailQueue] Queue error: ${err.message}`);
        });

        logger.info('[BullMQ:EmailQueue] Email queue initialized');
        return emailQueue;
    } catch (err) {
        logger.warn(`[BullMQ:EmailQueue] Failed to initialize queue: ${err.message}`);
        return null;
    }
};

const redactFailedJobData = async (job) => {
    if (job && job.data && job.data.html && typeof job.updateData === 'function') {
        const { redactTokens } = require('../services/email.service');
        const sanitizedHtml = redactTokens(job.data.html);
        await job.updateData({
            ...job.data,
            html: sanitizedHtml
        });
        return true;
    }
    return false;
};

const createEmailWorker = (processor) => {
    if (emailWorker) return emailWorker;

    const connection = getRedisConnectionOptions();
    if (!connection) {
        logger.warn('[BullMQ:EmailWorker] Redis connection not configured. Worker not started.');
        return null;
    }

    try {
        emailWorker = new Worker(QUEUE_NAME, processor, {
            connection,
            concurrency: 5
        });

        emailWorker.on('completed', (job) => {
            logger.info(`[BullMQ:EmailWorker] Job ${job.id} (${job.name}) completed successfully`);
        });

        emailWorker.on('failed', async (job, err) => {
            logger.error(`[BullMQ:EmailWorker] Job ${job?.id} (${job?.name}) failed: ${err.message}`);
            // Redact sensitive action-link tokens from failed job stored data
            try {
                await redactFailedJobData(job);
                logger.info(`[BullMQ:EmailWorker] Redacted tokens from failed job ${job?.id} data`);
            } catch (redactErr) {
                logger.warn(`[BullMQ:EmailWorker] Could not redact tokens on failed job ${job?.id}: ${redactErr.message}`);
            }
        });

        emailWorker.on('error', (err) => {
            logger.warn(`[BullMQ:EmailWorker] Worker error: ${err.message}`);
        });

        logger.info('[BullMQ:EmailWorker] Email worker initialized');
        return emailWorker;
    } catch (err) {
        logger.warn(`[BullMQ:EmailWorker] Failed to initialize worker: ${err.message}`);
        return null;
    }
};

const isEmailWorkerRunning = () => Boolean(emailWorker && !emailWorker.closing);

const closeQueue = async () => {
    if (emailQueue) {
        await emailQueue.close();
        emailQueue = null;
    }
    if (emailWorker) {
        await emailWorker.close();
        emailWorker = null;
    }
};

module.exports = {
    QUEUE_NAME,
    sanitizeJobId,
    enqueueEmailJob,
    getEmailQueue,
    createEmailWorker,
    isEmailWorkerRunning,
    redactFailedJobData,
    closeQueue
};
