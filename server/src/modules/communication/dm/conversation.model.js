const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
    orgId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
    },
    participants: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    }],
    lastMessage: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'DirectMessage'
    }
}, { timestamps: true });

conversationSchema.index({ participants: 1 });
conversationSchema.index({ orgId: 1, participants: 1 });

module.exports = mongoose.model('Conversation', conversationSchema);
