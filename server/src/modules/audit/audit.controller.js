const AuditLog = require('./audit.model');

const getAuditLogs = async (req, res) => {
    try {
        const query = { orgId: req.orgId };

        if (req.query.entityType) query.entityType = req.query.entityType;
        if (req.query.entityId) query.entityId = req.query.entityId;
        if (req.query.actorId) query.actorId = req.query.actorId;

        const logs = await AuditLog.find(query)
            .sort({ createdAt: -1 })
            .populate('actorId', 'name email')
            .limit(100);

        res.json(logs);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = { getAuditLogs };
