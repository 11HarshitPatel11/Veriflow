const http = require('http');
const app = require('./app');
const connectDB = require('./config/db');
const logger = require('./utils/logger');
const { initSocket } = require('./socket');
const { initCronJobs } = require('./jobs/cron');

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
initSocket(server);

connectDB().then(() => {
    initCronJobs(); // Initialize background routines

    // Only listen if not running on Vercel Serverless (Vercel provides its own port and calls the exported app)
    if (process.env.NODE_ENV !== 'production' || process.env.VERCEL !== '1') {
        server.listen(PORT, () => {
            logger.info(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
        });
    }
});

module.exports = app;
