const winston = require('winston');
const { redact } = require('./redact');

const redactFormat = winston.format((info) => {
    if (info.message && typeof info.message === 'object') {
        info.message = redact(info.message);
    }
    for (const key of Object.keys(info)) {
        if (key !== 'level' && key !== 'message' && key !== 'timestamp') {
            info[key] = redact(info[key]);
        }
    }
    return info;
})();

const logFormat = winston.format.combine(
    redactFormat,
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
        const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
        return `${timestamp} [${String(level).toUpperCase()}]: ${stack || message}${metaStr}`;
    })
);

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: logFormat,
    transports: [
        new winston.transports.Console()
    ]
});

module.exports = logger;
