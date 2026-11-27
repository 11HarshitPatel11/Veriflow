const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const mongoSanitize = require('express-mongo-sanitize');
const errorHandler = require('./middlewares/error.middleware');
const { getRedisClient } = require('./config/redis');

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

// Configure trust proxy for reverse proxies (Render, AWS ALB, Nginx) so express-rate-limit resolves real client IP
app.set('trust proxy', 1);

// Request ID middleware (must be first)
app.use((req, res, next) => {
    const requestId = req.headers['x-request-id'] || require('crypto').randomUUID();
    req.id = requestId;
    res.setHeader('x-request-id', requestId);
    next();
});

// Central standardized error shape normalizer for all 4xx/5xx responses
app.use((req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = (body) => {
        if (res.statusCode >= 400 && body && typeof body === 'object' && !Array.isArray(body)) {
            const message = body.message || body.error?.message || (res.statusCode >= 500 ? 'Internal Server Error' : 'Request failed');
            const code = body.error?.code || body.code || (
                res.statusCode === 400 ? 'BAD_REQUEST' :
                res.statusCode === 401 ? 'UNAUTHORIZED' :
                res.statusCode === 403 ? 'FORBIDDEN' :
                res.statusCode === 404 ? 'NOT_FOUND' :
                res.statusCode === 409 ? 'CONFLICT' :
                res.statusCode === 429 ? 'RATE_LIMIT_EXCEEDED' :
                'INTERNAL_ERROR'
            );
            const requestId = req.id || req.headers?.['x-request-id'] || null;

            body.success = false;
            body.message = message;
            body.error = {
                code,
                message,
                ...(body.error && typeof body.error === 'object' ? body.error : {}),
                ...(body.details || body.errors ? { details: body.details || body.errors } : {}),
                requestId
            };
        }
        return originalJson(body);
    };
    next();
});

// 1. Helmet
app.use(helmet());

// 2. CORS
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true
}));

// 3. Body parsers with 100kb limit
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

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

const rateLimitErrorHandler = (message) => (req, res, next, options) => {
    res.status(options.statusCode || 429).json({
        success: false,
        message,
        error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message,
            requestId: req.id || null
        }
    });
};

// 5. Rate limiters
const limiter = rateLimit({
    windowMs: 10 * 60 * 1000, // 10 mins
    max: process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'development' ? 5000 : 200,
    store: createRateLimitStore('global'),
    passOnStoreError: true,
    handler: rateLimitErrorHandler('Too many requests from this IP, please try again after 10 minutes')
});
app.use(limiter);

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 mins
    max: 10,
    store: createRateLimitStore('auth'),
    passOnStoreError: true,
    handler: rateLimitErrorHandler('Too many authentication attempts, please try again after 15 minutes'),
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => process.env.NODE_ENV === 'test' && !req.headers['x-test-rate-limit']
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);

if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// 6. Routes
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

// 7. 404 handler
const AppError = require('./utils/AppError');
app.use((req, res, next) => {
    next(new AppError(`Route ${req.originalUrl} not found`, 404, 'NOT_FOUND'));
});

// 8. Global error handling middleware
app.use(errorHandler);

module.exports = app;
