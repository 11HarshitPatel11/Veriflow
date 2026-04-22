const AuditLog = require('./audit.model');

const createAuditLog = async ({ orgId, actorId, action, entityType, entityId, details, req }) => {
    try {
        await AuditLog.create({
            orgId,
            actorId,
            action,
            entityType,
            entityId,
            details,
            ipAddress: req?.ip,
            userAgent: req?.headers['user-agent']
        });
    } catch (error) {
        console.error('Audit Log Error:', error);
        // We don't want to crash the request if audit logging fails, 
        // but in production we might want to handle this more strictly
    }
};

module.exports = { createAuditLog };
