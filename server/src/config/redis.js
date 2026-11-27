const Redis = require('ioredis');
const logger = require('../utils/logger');

let redisClient = null;
let isConnected = false;

const initRedis = () => {
    // In test environment, skip Redis unless explicitly enabled
    if (process.env.NODE_ENV === 'test' && !process.env.TEST_REDIS) {
        return null;
    }

    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl && process.env.NODE_ENV !== 'production' && !process.env.REDIS_HOST) {
        return null;
    }

    if (redisClient) {
        return redisClient;
    }

    try {
        const options = {
            maxRetriesPerRequest: null, // Required by BullMQ
            enableReadyCheck: false,
            lazyConnect: true,
            retryStrategy(times) {
                if (times > 3 && process.env.NODE_ENV !== 'production') {
                    return null; // Stop reconnecting after 3 tries in development
                }
                return Math.min(times * 200, 3000);
            }
        };

        if (redisUrl) {
            redisClient = new Redis(redisUrl, options);
        } else {
            redisClient = new Redis({
                host: process.env.REDIS_HOST || '127.0.0.1',
                port: parseInt(process.env.REDIS_PORT || '6379', 10),
                ...options
            });
        }

        redisClient.on('connect', () => {
            isConnected = true;
            logger.info('[Redis] Connected successfully');
        });

        redisClient.on('ready', () => {
            isConnected = true;
        });

        redisClient.on('error', (err) => {
            isConnected = false;
            logger.warn(`[Redis] Connection warning: ${err.message}`);
        });

        redisClient.on('close', () => {
            isConnected = false;
        });

        // Trigger connection asynchronously
        redisClient.connect().catch((err) => {
            logger.warn(`[Redis] Initial connection deferred or failed: ${err.message}`);
        });

        return redisClient;
    } catch (err) {
        logger.warn(`[Redis] Failed to initialize client: ${err.message}`);
        return null;
    }
};

const getRedisClient = () => {
    if (!redisClient && !isConnected) {
        return initRedis();
    }
    return redisClient;
};

const isRedisAvailable = () => {
    return isConnected && redisClient && (redisClient.status === 'ready' || redisClient.status === 'connect');
};

const _setRedisClientForTesting = (mockClient, connected = false) => {
    redisClient = mockClient;
    isConnected = connected;
};

module.exports = {
    initRedis,
    getRedisClient,
    isRedisAvailable,
    _setRedisClientForTesting
};
