const Channel = require('./channel.model');
const Message = require('./message.model');
const AppError = require('../../../utils/AppError');

/**
 * Shared service for sending a channel message (unified for REST controller and WebSocket)
 */
const sendChannelMessage = async ({ channelId, orgId, userId, content, io }) => {
    // 1. Tenancy and channel existence verification
    const channel = await Channel.findOne({ _id: channelId, orgId });
    if (!channel) {
        throw new AppError('Channel not found or cross-tenant access denied', 404, 'NOT_FOUND');
    }

    // 2. Private channel authorization
    if (channel.type === 'private' && !channel.members.some(m => m.toString() === userId.toString())) {
        throw new AppError('Access denied: not a member of private channel', 403, 'FORBIDDEN');
    }

    // 3. Persist to DB with orgId
    const message = await Message.create({
        orgId: channel.orgId,
        channelId,
        senderId: userId,
        content
    });

    await message.populate('senderId', 'name avatar email');

    // 4. Realtime broadcast to room (avoids circular require by accepting io or lazily resolving)
    const activeIo = io || (() => {
        try {
            return require('../../../socket').getIo();
        } catch {
            return null;
        }
    })();

    if (activeIo) {
        activeIo.to(`channel_${channelId}`).emit('new_channel_message', message);
    }

    return message;
};

module.exports = {
    sendChannelMessage
};
