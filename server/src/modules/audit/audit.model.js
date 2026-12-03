const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
    orgId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: function () {
            return !['AUTH', 'SESSION'].includes(this.entityType);
        },
        index: true
    },
    actorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: function () {
            return !['AUTH', 'SESSION'].includes(this.entityType) && this.action !== 'LOGIN_FAILURE' && this.action !== 'ACCOUNT_LOCKED' && this.action !== 'REFRESH_REUSE_DETECTED';
        }
    },
    action: {
        type: String,
        required: true
    },
    entityType: {
        type: String,
        enum: ['WORKFLOW', 'PROJECT', 'TASK', 'USER', 'ORGANIZATION', 'INVITE', 'ROLE', 'CHANNEL', 'ANNOUNCEMENT', 'EVENT', 'AUTH', 'SESSION'],
        required: true
    },
    entityId: {
        type: mongoose.Schema.Types.ObjectId,
        required: function () {
            return !['AUTH', 'SESSION'].includes(this.entityType);
        }
    },
    details: {
        type: mongoose.Schema.Types.Mixed
    },
    ipAddress: String,
    userAgent: String
}, {
    timestamps: { createdAt: true, updatedAt: false }
});

// Composite index for fast audit queries by org and recency
auditLogSchema.index({ orgId: 1, createdAt: -1 });

// Audit logs are strictly immutable: reject save mutations on existing docs
auditLogSchema.pre('save', function (next) {
    if (!this.isNew) {
        throw new Error('Audit logs are immutable');
    }
    next();
});

// Reject all update and delete queries on AuditLog
const immutableError = function () {
    throw new Error('Audit logs are immutable and cannot be updated or deleted');
};

auditLogSchema.pre('updateOne', immutableError);
auditLogSchema.pre('updateMany', immutableError);
auditLogSchema.pre('findOneAndUpdate', immutableError);
auditLogSchema.pre('findOneAndDelete', immutableError);
auditLogSchema.pre('deleteOne', immutableError);
auditLogSchema.pre('deleteMany', immutableError);
auditLogSchema.pre('replaceOne', immutableError);
auditLogSchema.pre('remove', immutableError);

module.exports = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);
