const Channel = require('./channel.model');
const Message = require('./message.model');
const { getIo } = require('../../../socket');

exports.createChannel = async (req, res) => {
    try {
        const { name, description, type } = req.body;
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;
        if (!orgId) return res.status(400).json({ message: 'Organization ID missing' });

        // Check if channel exists
        const existingChannel = await Channel.findOne({ orgId, name: name.toLowerCase() });
        if (existingChannel) {
            return res.status(400).json({ message: 'Channel name already exists in this organization' });
        }

        const channel = new Channel({
            orgId,
            name: name.toLowerCase(),
            description,
            type: type || 'public',
            createdBy: req.user.id,
            members: [req.user.id],
            admins: [req.user.id]
        });

        await channel.save();
        await channel.populate('members', 'name avatar email');
        res.status(201).json(channel);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getChannels = async (req, res) => {
    try {
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;
        if (!orgId) return res.status(400).json({ message: 'Organization ID missing' });
        const channels = await Channel.find({
            orgId,
            $or: [
                { type: 'public' },
                { members: req.user.id }
            ]
        })
        .populate('members', 'name avatar email')
        .populate('admins', 'name avatar email');
        res.status(200).json(channels);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.joinChannel = async (req, res) => {
    try {
        const { channelId } = req.params;
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;
        const channel = await Channel.findOne({ _id: channelId, orgId });

        if (!channel) return res.status(404).json({ message: 'Channel not found' });
        if (channel.type === 'private' && !channel.members.includes(req.user.id)) {
            // Usually private channels require an invite, but for simplify:
            return res.status(403).json({ message: 'Cannot join private channel directly' });
        }

        if (!channel.members.includes(req.user.id)) {
            channel.members.push(req.user.id);
            await channel.save();
        }

        res.status(200).json(channel);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getMessages = async (req, res) => {
    try {
        const { channelId } = req.params;
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;
        
        // Ensure access check
        const channel = await Channel.findById(channelId);
        if (!channel || channel.orgId.toString() !== orgId.toString()) {
            return res.status(404).json({ message: 'Channel not found' });
        }
        if (channel.type === 'private' && !channel.members.includes(req.user.id)) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const messages = await Message.find({ channelId })
            .populate('senderId', 'name avatar email')
            .sort({ createdAt: 1 });
            
        res.status(200).json(messages);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.sendMessage = async (req, res) => {
    try {
        const { channelId } = req.params;
        const { content } = req.body;
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;

        const channel = await Channel.findById(channelId);
        if (!channel || channel.orgId.toString() !== orgId.toString()) {
            return res.status(404).json({ message: 'Channel not found' });
        }

        const message = new Message({
            channelId,
            senderId: req.user.id,
            content
        });

        await message.save();
        await message.populate('senderId', 'name avatar email');

        // Socket IO Realtime Broadcast
        const io = getIo();
        io.to(`channel_${channelId}`).emit('new_channel_message', message);

        res.status(201).json(message);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
