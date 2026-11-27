const logger = require('../utils/logger');
const AppError = require('../utils/AppError');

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
        return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', issues));
    }
};

module.exports = validate;
