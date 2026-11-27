const http = require('http');
const app = require('./app');
const connectDB = require('./config/db');
const logger = require('./utils/logger');
const { initSocket } = require('./socket');
const { initCronJobs } = require('./jobs/cron');
const { gracefulShutdown } = require('./utils/shutdown');

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
const io = initSocket(server);

connectDB().then(() => {
    initCronJobs(); // Initialize background routines

    // Only listen if not running on Vercel Serverless (Vercel provides its own port and calls the exported app)
    if (process.env.NODE_ENV !== 'production' || process.env.VERCEL !== '1') {
        server.listen(PORT, () => {
            logger.info(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
        });
    }

    const handleSignal = (signal) => {
        logger.info(`[Process] Received ${signal}. Initiating graceful shutdown...`);
        gracefulShutdown({ server, io, exitProcess: true });
    };

    process.on('SIGTERM', () => handleSignal('SIGTERM'));
    process.on('SIGINT', () => handleSignal('SIGINT'));
});

module.exports = app;
