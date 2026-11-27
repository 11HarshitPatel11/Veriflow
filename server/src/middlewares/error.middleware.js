const logger = require('../utils/logger');

/**
 * Central Error Handling Middleware
 * Returns standard error format:
 * {
 *   success: false,
 *   error: { code, message, details, requestId },
 *   message // @deprecated Kept for frontend backwards compatibility
 * }
 */
const errorHandler = (err, req, res, next) => {
    logger.error(`${err.name || 'Error'}: ${err.message}`, {
        stack: err.stack,
        url: req.originalUrl,
        method: req.method,
        requestId: req.id || null
    });

    let statusCode = err.statusCode || err.status || (res.statusCode !== 200 ? res.statusCode : 500);
    let message = err.message || 'Internal Server Error';
    let code = err.code || (statusCode >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST');
    let details = err.details || null;

    // Handle specific Mongoose/Database errors
    if (err.name === 'ValidationError') {
        statusCode = 400;
        code = 'VALIDATION_ERROR';
        message = Object.values(err.errors).map(val => val.message).join(', ');
        details = err.errors;
    } else if (err.code === 11000) {
        statusCode = 400;
        code = 'DUPLICATE_KEY_ERROR';
        message = 'Duplicate field value entered';
    } else if (err.name === 'CastError') {
        statusCode = 404;
        code = 'NOT_FOUND';
        message = `Resource not found with id of ${err.value}`;
    }

    res.status(statusCode).json({
        success: false,
        /** @deprecated Use error.message instead */
        message,
        error: {
            code,
            message,
            details,
            requestId: req.id || null
        },
        stack: process.env.NODE_ENV === 'production' ? null : err.stack
    });
};

module.exports = errorHandler;
