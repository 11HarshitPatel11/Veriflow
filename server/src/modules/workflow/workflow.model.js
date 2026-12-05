const mongoose = require('mongoose');

const workflowHistorySchema = new mongoose.Schema({
    status: String,
    action: String,
    actorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    comment: String
});

const approvalStepSchema = new mongoose.Schema({
    level: {
        type: Number,
        required: true
    },
    role: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['PENDING', 'APPROVED', 'REJECTED'],
        default: 'PENDING'
    },
    approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    approvedAt: Date
});

const workflowSchema = new mongoose.Schema({
    orgId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
        index: true
    },
    type: {
        type: String,
        enum: ['APPROVAL', 'INCIDENT'],
        required: true
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true
    },
    status: {
        type: String,
        required: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    metadata: {
        type: Map,
        of: mongoose.Schema.Types.Mixed
    },
    approvalSteps: [approvalStepSchema],
    history: [workflowHistorySchema]
}, {
    timestamps: true,
    optimisticConcurrency: true
});

workflowSchema.index({ orgId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.models.Workflow || mongoose.model('Workflow', workflowSchema);
