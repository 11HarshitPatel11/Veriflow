const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const connectDB = require('./config/db');
const logger = require('./utils/logger');
const errorHandler = require('./middlewares/error.middleware');

// Route imports
const authRoutes = require('./modules/auth/auth.routes');
const workflowRoutes = require('./modules/workflow/workflow.routes');
const auditRoutes = require('./modules/audit/audit.routes');
const notificationRoutes = require('./modules/notification/notification.routes');
const roleRoutes = require('./modules/role/role.routes');
const communicationRoutes = require('./modules/communication/communication.routes');
const calendarRoutes = require('./modules/calendar/event.routes');
const inviteRoutes = require('./modules/invite/invite.routes');

const app = express();

// Security Middleware
app.use(helmet()); // Set security HTTP headers
app.use(mongoSanitize()); // Prevent NoSQL injection
app.use(xss()); // Prevent XSS attacks

const limiter = rateLimit({
    windowMs: 10 * 60 * 1000, // 10 mins
    max: 200, // limit each IP to 200 requests per window
    message: 'Too many requests from this IP, please try again after 10 minutes'
});
app.use(limiter);

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true
}));
app.use(express.json());
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/workflows', workflowRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/communication', communicationRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/invites', inviteRoutes);
app.use('/api/orgs/:orgId/invites', inviteRoutes);
app.use('/api/orgs/:orgId/invite', inviteRoutes);

app.get('/', (req, res) => {
    res.send('ORBIT API is running securely...');
});

// Use global error handling middleware
app.use(errorHandler);

const http = require('http');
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

// Export the Express app for Vercel serverless functions
module.exports = app;
