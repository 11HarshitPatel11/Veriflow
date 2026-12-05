const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const mongoSanitize = require('express-mongo-sanitize');
const mongoose = require('mongoose');
const errorHandler = require('./middlewares/error.middleware');
const AppError = require('./utils/AppError');
const logger = require('./utils/logger');
const { getRedisClient, isRedisAvailable } = require('./config/redis');
const { getIsShuttingDown } = require('./utils/shutdown');

// Route imports
const authRoutes = require('./modules/auth/auth.routes');
const workflowRoutes = require('./modules/workflow/workflow.routes');
const auditRoutes = require('./modules/audit/audit.routes');
const notificationRoutes = require('./modules/notification/notification.routes');
const roleRoutes = require('./modules/role/role.routes');
const communicationRoutes = require('./modules/communication/communication.routes');
const calendarRoutes = require('./modules/calendar/event.routes');
const inviteRoutes = require('./modules/invite/invite.routes');
const organizationRoutes = require('./modules/organization/organization.routes');
const projectRoutes = require(path.join(__dirname, '../dist/modules/project/project.routes'));
const taskRoutes = require(path.join(__dirname, '../dist/modules/task/task.routes'));
const workloadRoutes = require(path.join(__dirname, '../dist/modules/task/workload.routes'));
const notificationPreferenceRoutes = require(path.join(
    __dirname,
    '../dist/modules/notification/notificationPreference.routes'
));
const decisionRoutes = require(path.join(__dirname, '../dist/modules/decision/decision.routes'));

const app = express();

// Configure trust proxy for reverse proxies (Render, AWS ALB, Nginx) so express-rate-limit resolves real client IP
app.set('trust proxy', 1);

// Shutdown guard: return 503 if server shutdown has initiated
app.use((req, res, next) => {
    if (getIsShuttingDown()) {
        res.setHeader('Connection', 'close');
        return next(new AppError('Server is shutting down, please try again shortly', 503, 'SERVER_SHUTTING_DOWN'));
    }
    next();
});

// Request ID middleware (must be first)
app.use((req, res, next) => {
    const requestId = req.headers['x-request-id'] || require('crypto').randomUUID();
    req.id = requestId;
    res.setHeader('x-request-id', requestId);
    next();
});

// 1. Helmet
app.use(helmet());

// 2. CORS
const allowedOrigins = [
    process.env.FRONTEND_URL || 'http://localhost:5173',
    'http://localhost:5173',
    'http://127.0.0.1:5173'
];
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true
}));

// 3. Body parsers with 100kb limit & Cookie parser
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());

// 4. Mongo Sanitize (must be AFTER express.json)
app.use(mongoSanitize());

// Helper to configure Redis store for distributed rate limiting
const createRateLimitStore = (prefix) => {
    const client = getRedisClient();
    if (!client) return undefined;
    try {
        return new RedisStore({
            sendCommand: (...args) => client.call(...args),
            prefix: `rl:${prefix}:`
        });
    } catch {
        return undefined;
    }
};

// Fail-closed gate: In production, auth routes require an active Redis rate limit store
const authRateLimitGate = (req, res, next) => {
    if (process.env.NODE_ENV === 'production') {
        const client = getRedisClient();
        if (!client || !isRedisAvailable()) {
            logger.error('[RateLimit:Auth] Redis rate limit store is unavailable in production. Failing closed with 503.');
            return next(new AppError('Authentication service temporarily unavailable, please try again shortly', 503, 'SERVICE_UNAVAILABLE'));
        }
    }
    next();
};

// 5. Rate limiters
const limiter = rateLimit({
    windowMs: 10 * 60 * 1000, // 10 mins
    max: process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'development' ? 5000 : 200,
    store: process.env.NODE_ENV === 'production' ? createRateLimitStore('global') : undefined,
    passOnStoreError: true,
    handler: (req, res, next, options) => {
        next(new AppError('Too many requests from this IP, please try again after 10 minutes', options.statusCode || 429, 'RATE_LIMIT_EXCEEDED'));
    }
});
app.use(limiter);

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 mins
    max: process.env.NODE_ENV === 'development' ? 50 : 10,
    store: process.env.NODE_ENV === 'production' ? createRateLimitStore('auth') : undefined,
    passOnStoreError: process.env.NODE_ENV !== 'production',
    handler: (req, res, next, options) => {
        next(new AppError('Too many authentication attempts, please try again after 15 minutes', options.statusCode || 429, 'RATE_LIMIT_EXCEEDED'));
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => process.env.NODE_ENV === 'test' && !req.headers['x-test-rate-limit']
});
app.use('/api/auth/login', authRateLimitGate, authLimiter);
app.use('/api/auth/register', authRateLimitGate, authLimiter);
app.use('/api/auth/forgot-password', authRateLimitGate, authLimiter);

if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// Liveness Probe (GET /health)
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'healthy',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// Readiness Probe (GET /ready) - Checks MongoDB and Redis
app.get('/ready', (req, res) => {
    const isMongoConnected = mongoose.connection.readyState === 1;
    const redisAvailable = isRedisAvailable();
    const redisRequired = process.env.NODE_ENV === 'production';

    const isReady = isMongoConnected && (!redisRequired || redisAvailable);

    const checks = {
        database: isMongoConnected ? 'connected' : 'disconnected',
        redis: redisAvailable ? 'connected' : (redisRequired ? 'disconnected' : 'optional')
    };

    if (isReady) {
        res.status(200).json({
            status: 'ready',
            checks,
            timestamp: new Date().toISOString()
        });
    } else {
        res.status(503).json({
            status: 'not_ready',
            checks,
            timestamp: new Date().toISOString()
        });
    }
});

// 6. Routes
app.use('/api/auth', authRoutes);
app.use('/api/workflows', workflowRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/communication', communicationRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/invites', inviteRoutes);
app.use('/api/orgs/:orgId/invites', inviteRoutes);
app.use('/api/orgs/:orgId/invite', inviteRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/workload', workloadRoutes);
app.use('/api/notification-preferences', notificationPreferenceRoutes);
app.use('/api/decisions', decisionRoutes);

app.get('/', (req, res) => {
    res.send('Veriflow API is running securely...');
});

// 7. 404 handler
app.use((req, res, next) => {
    next(new AppError(`Route ${req.originalUrl} not found`, 404, 'NOT_FOUND'));
});

// 8. Global error handling middleware
app.use(errorHandler);

module.exports = app;
