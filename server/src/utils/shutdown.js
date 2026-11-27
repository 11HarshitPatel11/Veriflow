const mongoose = require('mongoose');
const logger = require('./logger');
const { closeQueue: closeEmailQueue } = require('../queues/email.queue');
const { closeReminderQueue } = require('../queues/reminder.queue');

let isShuttingDown = false;

const getIsShuttingDown = () => isShuttingDown;

const setIsShuttingDownForTesting = (val) => {
    isShuttingDown = val;
};

const gracefulShutdown = async ({ server, io, timeoutMs = 10000, terminateProcess = true, exitProcess } = {}) => {
    const shouldTerminate = exitProcess !== undefined ? exitProcess : terminateProcess;
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.info('[Shutdown] Graceful shutdown sequence initiated...');

    // 10s hard timeout to guarantee termination
    const hardTimeoutTimer = setTimeout(() => {
        logger.error('[Shutdown] Forced shutdown after hard timeout');
        if (shouldTerminate) process.exit(1);
    }, timeoutMs);
    if (hardTimeoutTimer.unref) hardTimeoutTimer.unref();

    try {
        // 1. Stop accepting new HTTP connections (existing in-flight requests will finish)
        if (server && server.close) {
            await new Promise((resolve) => {
                server.close((err) => {
                    if (err) logger.warn(`[Shutdown] Error closing HTTP server: ${err.message}`);
                    else logger.info('[Shutdown] HTTP server closed to new connections');
                    resolve();
                });
            });
        }

        // 2. Close Socket.io connections gracefully
        if (io && io.close) {
            await new Promise((resolve) => {
                io.close((err) => {
                    if (err) logger.warn(`[Shutdown] Error closing Socket.io: ${err.message}`);
                    else logger.info('[Shutdown] Socket.io connections drained');
                    resolve();
                });
            });
        }

        // 3. Drain BullMQ queues and workers
        await closeEmailQueue();
        await closeReminderQueue();
        logger.info('[Shutdown] BullMQ queues closed');

        // 4. Close MongoDB connection
        if (mongoose.connection && mongoose.connection.readyState !== 0) {
            await mongoose.connection.close(false);
            logger.info('[Shutdown] MongoDB connection closed');
        }

        clearTimeout(hardTimeoutTimer);
        logger.info('[Shutdown] Graceful shutdown completed cleanly');

        if (shouldTerminate) {
            process.exit(0);
        }
    } catch (err) {
        logger.error(`[Shutdown] Error during graceful shutdown: ${err.message}`);
        clearTimeout(hardTimeoutTimer);
        if (shouldTerminate) process.exit(1);
    }
};

module.exports = {
    gracefulShutdown,
    getIsShuttingDown,
    setIsShuttingDownForTesting
};
