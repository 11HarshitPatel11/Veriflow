const mongoose = require('mongoose');

const workflowTokenSchema = new mongoose.Schema({
    tokenHash: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    workflowId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Workflow',
        required: true,
        index: true
    },
    level: {
        type: Number,
        required: true
    },
    action: {
        type: String,
        enum: ['APPROVE', 'REJECT'],
        required: true
    },
    approverUserId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    used: {
        type: Boolean,
        default: false
    },
    usedAt: Date,
    expiresAt: {
        type: Date,
        required: true
    }
}, { timestamps: true });

// TTL index to automatically clean up old tokens after 7 days
workflowTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.models.WorkflowToken || mongoose.model('WorkflowToken', workflowTokenSchema);
