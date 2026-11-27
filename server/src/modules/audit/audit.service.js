const AuditLog = require('./audit.model');
const logger = require('../../utils/logger');

const logSecurityEvent = async ({
    action,
    entityType = 'AUTH',
    actorId = null,
    entityId = null,
    orgId = null,
    details = {},
    req = null
}) => {
    try {
        const ipAddress = req?.ip || req?.connection?.remoteAddress || '127.0.0.1';
        const userAgent = req?.headers?.['user-agent'] || 'Unknown';

        // Deep scrub of sensitive keywords (e.g. password) from details
        const sanitizedDetails = { ...details };
        delete sanitizedDetails.password;
        delete sanitizedDetails.currentPassword;
        delete sanitizedDetails.newPassword;
        delete sanitizedDetails.token;

        const auditData = {
            action,
            entityType,
            details: sanitizedDetails,
            ipAddress,
            userAgent
        };

        if (actorId) auditData.actorId = actorId;
        if (entityId) auditData.entityId = entityId;
        if (orgId) auditData.orgId = orgId;

        await AuditLog.create(auditData);
    } catch (err) {
        logger.error(`[Audit] Failed to record security event ${action}: ${err.message}`);
    }
};

const createAuditLog = async ({ orgId, actorId, action, entityType, entityId, details, req }) => {
    return logSecurityEvent({
        action,
        entityType,
        actorId,
        entityId,
        orgId,
        details,
        req
    });
};

module.exports = {
    logSecurityEvent,
    createAuditLog
};
