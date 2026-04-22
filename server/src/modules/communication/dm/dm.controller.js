const Conversation = require('./conversation.model');
const DirectMessage = require('./directMessage.model');
const User = require('../../auth/user.model'); // adjust path if needed
const { getIo } = require('../../../socket');

exports.getConversations = async (req, res) => {
    try {
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;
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
        const { userId } = req.params; // Target user
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;

        // Ensure both users are in same org
        // In a real app, verify target user exists and is in `req.user.orgId`.
        
        // Find existing conversation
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
        
        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: req.user.id
        });

        if (!conversation) return res.status(404).json({ message: 'Conversation not found' });

        const messages = await DirectMessage.find({ conversationId })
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

        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: req.user.id
        });

        if (!conversation) return res.status(404).json({ message: 'Conversation not found' });

        const message = new DirectMessage({
            conversationId,
            senderId: req.user.id,
            content
        });

        await message.save();
        await message.populate('senderId', 'name avatar');

        conversation.lastMessage = message._id;
        await conversation.save();

        const io = getIo();
        io.to(`conversation_${conversationId}`).emit('new_direct_message', message);
        
        // Notify the specific participants for unread badges etc
        conversation.participants.forEach(participant => {
            if (participant.toString() !== req.user.id) {
                io.to(`user_${participant}`).emit('direct_message_notification', message);
            }
        });

        res.status(201).json(message);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
