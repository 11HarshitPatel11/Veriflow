const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    tokenHash: {
        type: String,
        required: true,
        index: true
    },
    familyId: {
        type: String,
        required: true,
        index: true
    },
    userAgent: {
        type: String,
        default: ''
    },
    ip: {
        type: String,
        default: ''
    },
    lastUsedAt: {
        type: Date,
        default: Date.now
    },
    expiresAt: {
        type: Date,
        required: true,
        index: true
    },
    revokedAt: {
        type: Date,
        default: null,
        index: true
    },
    replacedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Session',
        default: null
    }
}, {
    timestamps: true
});

sessionSchema.index({ userId: 1, revokedAt: 1 });
sessionSchema.index({ familyId: 1, revokedAt: 1 });

module.exports = mongoose.models.Session || mongoose.model('Session', sessionSchema);
