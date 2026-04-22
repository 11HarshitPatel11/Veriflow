const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
    orgId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
        index: true
    },
    actorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    action: {
        type: String,
        required: true
    },
    entityType: {
        type: String,
        enum: ['WORKFLOW', 'USER', 'ORGANIZATION'],
        required: true
    },
    entityId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    details: {
        type: mongoose.Schema.Types.Mixed
    },
    ipAddress: String,
    userAgent: String
}, {
    timestamps: { createdAt: true, updatedAt: false }
});

// Audit logs should be read-only (immutable)
auditLogSchema.pre('save', function (next) {
    if (!this.isNew) {
        throw new Error('Audit logs are immutable');
    }
    next();
});

module.exports = mongoose.model('AuditLog', auditLogSchema);
