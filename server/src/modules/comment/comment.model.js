const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
    entityType: {
        type: String,
        enum: ['WORKFLOW', 'TASK'],
        default: 'WORKFLOW',
        required: true
    },
    workflowId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Workflow',
        default: null,
        index: true
    },
    taskId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task',
        default: null,
        index: true
    },
    orgId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true
    },
    authorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    message: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1000
    },
    isDecision: {
        type: Boolean,
        default: false
    },
    isEdited: {
        type: Boolean,
        default: false
    },
    isDeleted: {
        type: Boolean,
        default: false
    },
    mentions: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }]
}, {
    timestamps: true
});

commentSchema.index({ orgId: 1, workflowId: 1 });
commentSchema.index({ orgId: 1, taskId: 1 });
commentSchema.index({ orgId: 1, isDecision: 1, updatedAt: -1 });

module.exports = mongoose.models.Comment || mongoose.model('Comment', commentSchema);
