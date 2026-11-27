const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
    logger.error(`${err.name || 'Error'}: ${err.message}`, {
        stack: err.stack,
        url: req.originalUrl,
        method: req.method,
        requestId: req.id || req.headers?.['x-request-id'] || null
    });

    let statusCode = err.statusCode || err.status || (res.statusCode !== 200 ? res.statusCode : 500);
    let message = err.message || 'Internal Server Error';
    let code = err.code || (
        statusCode === 400 ? 'BAD_REQUEST' :
        statusCode === 401 ? 'UNAUTHORIZED' :
        statusCode === 403 ? 'FORBIDDEN' :
        statusCode === 404 ? 'NOT_FOUND' :
        statusCode === 409 ? 'CONFLICT' :
        statusCode === 429 ? 'RATE_LIMIT_EXCEEDED' :
        statusCode === 503 ? 'SERVICE_UNAVAILABLE' :
        'INTERNAL_ERROR'
    );
    let details = err.details || null;

    // Handle specific Mongoose/Database errors
    if (err.name === 'ValidationError') {
        statusCode = 400;
        code = 'VALIDATION_ERROR';
        message = Object.values(err.errors).map(val => val.message).join(', ');
        details = err.errors;
    } else if (err.code === 11000) {
        statusCode = 409;
        code = 'CONFLICT';
        message = 'Organization name taken';
    } else if (err.name === 'CastError') {
        statusCode = 404;
        code = 'NOT_FOUND';
        message = `Resource not found with id of ${err.value}`;
    }

    const responseBody = {
        success: false,
        /** @deprecated Use error.message instead */
        message,
        error: {
            code,
            message,
            details,
            requestId: req.id || req.headers?.['x-request-id'] || null
        }
    };

    if (details) {
        responseBody.errors = details;
    }

    if (process.env.NODE_ENV !== 'production' && err.stack) {
        responseBody.stack = err.stack;
    }

    res.status(statusCode).json(responseBody);
};

module.exports = errorHandler;
