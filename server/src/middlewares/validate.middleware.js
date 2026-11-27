const logger = require('../utils/logger');

const validate = (schema) => (req, res, next) => {
    try {
        const parsed = schema.parse({
            body: req.body,
            query: req.query,
            params: req.params,
        });
        if (parsed.body !== undefined) req.body = parsed.body;
        if (parsed.query !== undefined) req.query = parsed.query;
        if (parsed.params !== undefined) req.params = parsed.params;
        next();
    } catch (err) {
        logger.warn(`Validation Error: ${err.message}`);
        const issues = err.issues || err.errors || [];
        const message = 'Validation failed';
        return res.status(400).json({
            success: false,
            message,
            errors: issues,
            error: {
                code: 'VALIDATION_ERROR',
                message,
                details: issues,
                requestId: req.id || req.headers?.['x-request-id'] || null
            }
        });
    }
};

module.exports = validate;
