const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema({
    orgId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
    },
    title: {
        type: String,
        required: true,
        trim: true,
    },
    content: {
        type: String,
        required: true,
    },
    priority: {
        type: String,
        enum: ['normal', 'important', 'urgent'],
        default: 'normal',
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    publishedAt: {
        type: Date,
        default: Date.now,
    },
    isPinned: {
        type: Boolean,
        default: false,
    }
}, { timestamps: true });

announcementSchema.index({ orgId: 1, createdAt: -1 });

module.exports = mongoose.model('Announcement', announcementSchema);
