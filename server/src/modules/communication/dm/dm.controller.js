const Conversation = require('./conversation.model');
const DirectMessage = require('./directMessage.model');
const User = require('../../auth/user.model');
const { getIo } = require('../../../socket');

exports.getConversations = async (req, res) => {
    try {
        const orgId = req.orgId;
        const conversations = await Conversation.find({
            orgId,
            participants: req.user.id
        })
        .populate('participants', 'name email avatar')
        .populate('lastMessage')
        .sort({ updatedAt: -1 });

        res.status(200).json(conversations);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getOrCreateConversation = async (req, res) => {
    try {
        const { userId } = req.params;
        const orgId = req.orgId;

        // Verify target user is in the same organization
        const targetUser = await User.findOne({ _id: userId, 'organizations.orgId': orgId });
        if (!targetUser) {
            return res.status(404).json({ message: 'User not found in this organization' });
        }
        
        let conversation = await Conversation.findOne({
            orgId,
            participants: { $all: [req.user.id, userId] }
        }).populate('participants', 'name email avatar');

        if (!conversation) {
            conversation = new Conversation({
                orgId,
                participants: [req.user.id, userId]
            });
            await conversation.save();
            await conversation.populate('participants', 'name email avatar');
        }

        res.status(200).json(conversation);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getDirectMessages = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const orgId = req.orgId;
        
        const conversation = await Conversation.findOne({
            _id: conversationId,
            orgId,
            participants: req.user.id
        });

        if (!conversation) return res.status(404).json({ message: 'Conversation not found' });

        const messages = await DirectMessage.find({ conversationId, orgId })
            .populate('senderId', 'name avatar')
            .sort({ createdAt: 1 });

        res.status(200).json(messages);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.sendDirectMessage = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const { content } = req.body;
        const orgId = req.orgId;

        const conversation = await Conversation.findOne({
            _id: conversationId,
            orgId,
            participants: req.user.id
        });

        if (!conversation) return res.status(404).json({ message: 'Conversation not found' });

        const message = new DirectMessage({
            conversationId,
            orgId,
            senderId: req.user.id,
            content
        });

        await message.save();
        await message.populate('senderId', 'name avatar');

        conversation.lastMessage = message._id;
        await conversation.save();

        try {
            const io = getIo();
            io.to(`conversation_${conversationId}`).emit('new_direct_message', message);
            
            conversation.participants.forEach(participant => {
                if (participant.toString() !== req.user.id) {
                    io.to(`user_${participant}`).emit('direct_message_notification', message);
                }
            });
        } catch (socketErr) {
            // Ignore if socket not initialized
        }

        res.status(201).json(message);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
