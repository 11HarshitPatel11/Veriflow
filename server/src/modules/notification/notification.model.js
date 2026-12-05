const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    message: { type: String, required: true },
    type: { type: String, enum: ['INFO', 'WARNING', 'SUCCESS', 'ACTION_REQUIRED'], default: 'INFO' },
    link: { type: String },
    isRead: { type: Boolean, default: false },
    priority: { type: String, enum: ['urgent', 'normal', 'low'], default: 'normal' },
    batchKey: { type: String, default: null },
    batchExpiresAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    channel: { type: String, enum: ['in_app', 'email', 'both'], default: 'in_app' },
    entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    entityType: { type: String, default: null },
    batchCount: { type: Number, default: 1 }
}, { timestamps: true });

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, orgId: 1, priority: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, orgId: 1, batchKey: 1, batchExpiresAt: 1 });

module.exports = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
