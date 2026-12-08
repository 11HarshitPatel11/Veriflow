const socketIo = require('socket.io');
const path = require('path');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { z } = require('zod');
const logger = require('./utils/logger');
const { corsOriginDelegate } = require('./utils/corsOrigins');
const User = require('./modules/auth/user.model');
const Channel = require('./modules/communication/channels/channel.model');
const Message = require('./modules/communication/channels/message.model');
const Conversation = require('./modules/communication/dm/conversation.model');
const DirectMessage = require('./modules/communication/dm/directMessage.model');
const messageService = require('./modules/communication/channels/message.service');
const { Project } = require(path.join(__dirname, '../dist/modules/project/project.model'));

let io;

const socketMessageSchema = z.object({
    channelId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid channel ID'),
    content: z.string().trim().min(1, 'Message content cannot be empty').max(5000)
}).strict();

const socketDirectMessageSchema = z.object({
    conversationId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid conversation ID'),
    content: z.string().trim().min(1, 'Message content cannot be empty').max(5000)
}).strict();

const socketTypingSchema = z.object({
    channelId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid channel ID').optional(),
    conversationId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid conversation ID').optional()
}).strict().refine(data => data.channelId || data.conversationId, {
    message: 'Either channelId or conversationId is required'
});

const socketProjectSchema = z.object({
    projectId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid project ID')
}).strict();

const initSocket = (server) => {
    io = socketIo(server, {
        cors: {
            origin: corsOriginDelegate,
            methods: ['GET', 'POST'],
            credentials: true
        }
    });

    // Authentication Middleware: verify JWT on connection handshake
    io.use(async (socket, next) => {
        const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');
        if (!token) {
            return next(new Error('Authentication error: No token provided'));
        }
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findById(decoded.id).select('-password');
            if (!user || !user.isActive) {
                return next(new Error('Authentication error: User not found or inactive'));
            }
            socket.user = user;
            next();
        } catch (err) {
            return next(new Error('Authentication error: Invalid or expired token'));
        }
    });

    io.on('connection', (socket) => {
        logger.info(`User connected via socket: ${socket.user._id}`);

        // Join personal room for notifications & DM alerts
        socket.join(`user_${socket.user._id.toString()}`);

        // Join org room ONLY for orgs the user actually belongs to (verified from DB)
        if (Array.isArray(socket.user.organizations)) {
            for (const org of socket.user.organizations) {
                if (org.orgId) {
                    socket.join(`org_${org.orgId.toString()}`);
                }
            }
        }

        // join_channel: verify channel exists, belongs to user's org, and user has permission
        socket.on('join_channel', async (channelId) => {
            try {
                if (!channelId || !mongoose.Types.ObjectId.isValid(channelId)) {
                    return socket.emit('error', { message: 'Invalid channel ID' });
                }

                const userOrgIds = socket.user.organizations.map(o => o.orgId.toString());
                const channel = await Channel.findById(channelId);

                if (!channel || !userOrgIds.includes(channel.orgId.toString())) {
                    return socket.emit('error', { message: 'Channel not found or cross-tenant access denied' });
                }

                if (channel.type === 'private' && !channel.members.some(m => m.toString() === socket.user._id.toString())) {
                    return socket.emit('error', { message: 'Cannot join private channel without membership' });
                }

                socket.join(`channel_${channelId}`);
                logger.info(`User ${socket.user._id} joined channel ${channelId}`);
            } catch (err) {
                logger.error(`Error in join_channel: ${err.message}`);
                socket.emit('error', { message: 'Failed to join channel' });
            }
        });

        socket.on('leave_channel', (channelId) => {
            if (channelId) {
                socket.leave(`channel_${channelId}`);
            }
        });

        // join_conversation: verify user is a participant of the conversation
        socket.on('join_conversation', async (conversationId) => {
            try {
                if (!conversationId || !mongoose.Types.ObjectId.isValid(conversationId)) {
                    return socket.emit('error', { message: 'Invalid conversation ID' });
                }

                const userOrgIds = socket.user.organizations.map(o => o.orgId.toString());
                const conversation = await Conversation.findById(conversationId);

                if (!conversation || !userOrgIds.includes(conversation.orgId.toString())) {
                    return socket.emit('error', { message: 'Conversation not found or access denied' });
                }

                const isParticipant = conversation.participants.some(p => p.toString() === socket.user._id.toString());
                if (!isParticipant) {
                    return socket.emit('error', { message: 'You are not a participant in this conversation' });
                }

                socket.join(`conversation_${conversationId}`);
                logger.info(`User ${socket.user._id} joined conversation ${conversationId}`);
            } catch (err) {
                logger.error(`Error in join_conversation: ${err.message}`);
                socket.emit('error', { message: 'Failed to join conversation' });
            }
        });

        // send_message: validate payload with Zod, persist to DB with orgId, broadcast only after persisting
        socket.on('send_message', async (data, ack) => {
            try {
                const parsed = socketMessageSchema.safeParse(data);
                if (!parsed.success) {
                    const errResponse = { message: 'Validation failed', errors: parsed.error.issues };
                    if (typeof ack === 'function') ack({ success: false, ...errResponse });
                    return socket.emit('error', errResponse);
                }

                const { channelId, content } = parsed.data;
                const userOrgIds = socket.user.organizations.map(o => o.orgId.toString());
                const channel = await Channel.findById(channelId);

                if (!channel || !userOrgIds.includes(channel.orgId.toString())) {
                    const err = { message: 'Channel not found or access denied' };
                    if (typeof ack === 'function') ack({ success: false, ...err });
                    return socket.emit('error', err);
                }

                if (channel.type === 'private' && !channel.members.some(m => m.toString() === socket.user._id.toString())) {
                    const err = { message: 'Access denied: not a member of private channel' };
                    if (typeof ack === 'function') ack({ success: false, ...err });
                    return socket.emit('error', err);
                }

                // Delegate to shared message service for persistence and broadcast
                const message = await messageService.sendChannelMessage({
                    channelId,
                    orgId: channel.orgId,
                    userId: socket.user._id,
                    content,
                    io
                });

                if (typeof ack === 'function') ack({ success: true, message });
            } catch (err) {
                logger.error(`Error in send_message: ${err.message}`);
                const errMsg = err.statusCode === 403 ? err.message : 'Failed to send message';
                if (typeof ack === 'function') ack({ success: false, message: errMsg });
                socket.emit('error', { message: errMsg });
            }
        });

        // send_direct_message: validate with Zod, persist to DB with orgId, broadcast only after persisting
        socket.on('send_direct_message', async (data, ack) => {
            try {
                const parsed = socketDirectMessageSchema.safeParse(data);
                if (!parsed.success) {
                    const errResponse = { message: 'Validation failed', errors: parsed.error.issues };
                    if (typeof ack === 'function') ack({ success: false, ...errResponse });
                    return socket.emit('error', errResponse);
                }

                const { conversationId, content } = parsed.data;
                const userOrgIds = socket.user.organizations.map(o => o.orgId.toString());
                const conversation = await Conversation.findById(conversationId);

                if (!conversation || !userOrgIds.includes(conversation.orgId.toString())) {
                    const err = { message: 'Conversation not found or access denied' };
                    if (typeof ack === 'function') ack({ success: false, ...err });
                    return socket.emit('error', err);
                }

                const isParticipant = conversation.participants.some(p => p.toString() === socket.user._id.toString());
                if (!isParticipant) {
                    const err = { message: 'Access denied: not a participant' };
                    if (typeof ack === 'function') ack({ success: false, ...err });
                    return socket.emit('error', err);
                }

                // Persist direct message to DB with orgId
                const message = await DirectMessage.create({
                    orgId: conversation.orgId,
                    conversationId,
                    senderId: socket.user._id,
                    content
                });
                await message.populate('senderId', 'name avatar');

                conversation.lastMessage = message._id;
                await conversation.save();

                // Broadcast to conversation and participant notification rooms only AFTER persisting
                io.to(`conversation_${conversationId}`).emit('new_direct_message', message);
                conversation.participants.forEach(participant => {
                    if (participant.toString() !== socket.user._id.toString()) {
                        io.to(`user_${participant}`).emit('direct_message_notification', message);
                    }
                });

                if (typeof ack === 'function') ack({ success: true, message });
            } catch (err) {
                logger.error(`Error in send_direct_message: ${err.message}`);
                if (typeof ack === 'function') ack({ success: false, message: 'Failed to send direct message' });
                socket.emit('error', { message: 'Failed to send direct message' });
            }
        });

        // Typing indicators: validated with Zod, restricted to rooms the socket has joined
        socket.on('typing_start', (data) => {
            const parsed = socketTypingSchema.safeParse(data);
            if (!parsed.success) return;
            const { channelId, conversationId } = parsed.data;
            if (channelId && socket.rooms.has(`channel_${channelId}`)) {
                socket.to(`channel_${channelId}`).emit('user_typing', { userId: socket.user._id, channelId });
            } else if (conversationId && socket.rooms.has(`conversation_${conversationId}`)) {
                socket.to(`conversation_${conversationId}`).emit('user_typing', { userId: socket.user._id, conversationId });
            }
        });

        socket.on('typing_end', (data) => {
            const parsed = socketTypingSchema.safeParse(data);
            if (!parsed.success) return;
            const { channelId, conversationId } = parsed.data;
            if (channelId && socket.rooms.has(`channel_${channelId}`)) {
                socket.to(`channel_${channelId}`).emit('user_stopped_typing', { userId: socket.user._id, channelId });
            } else if (conversationId && socket.rooms.has(`conversation_${conversationId}`)) {
                socket.to(`conversation_${conversationId}`).emit('user_stopped_typing', { userId: socket.user._id, conversationId });
            }
        });

        // join_project: verify user belongs to the project's organization before joining project_<id>
        socket.on('join_project', async (data, ack) => {
            try {
                const parsed = socketProjectSchema.safeParse(data);
                if (!parsed.success) {
                    const errResponse = { message: 'Invalid project ID', errors: parsed.error.issues };
                    if (typeof ack === 'function') ack({ success: false, ...errResponse });
                    return socket.emit('error', errResponse);
                }

                const { projectId } = parsed.data;
                const userOrgIds = socket.user.organizations.map(o => o.orgId.toString());
                const project = await Project.findById(projectId).select('orgId').lean();

                if (!project || !userOrgIds.includes(project.orgId.toString())) {
                    const err = { message: 'Project not found or cross-tenant access denied' };
                    if (typeof ack === 'function') ack({ success: false, ...err });
                    return socket.emit('error', err);
                }

                socket.join(`project_${projectId}`);
                if (typeof ack === 'function') ack({ success: true, projectId });
                logger.info(`User ${socket.user._id} joined project ${projectId}`);
            } catch (err) {
                logger.error(`Error in join_project: ${err.message}`);
                if (typeof ack === 'function') ack({ success: false, message: 'Failed to join project' });
                socket.emit('error', { message: 'Failed to join project' });
            }
        });

        socket.on('leave_project', (data, ack) => {
            const parsed = socketProjectSchema.safeParse(data);
            if (!parsed.success) {
                if (typeof ack === 'function') ack({ success: false, message: 'Invalid project ID' });
                return;
            }
            socket.leave(`project_${parsed.data.projectId}`);
            if (typeof ack === 'function') ack({ success: true, projectId: parsed.data.projectId });
        });

        socket.on('disconnect', () => {
            logger.info(`User disconnected from socket: ${socket.user._id}`);
        });
    });

    return io;
};

const getIo = () => {
    if (!io) {
        throw new Error("Socket.io not initialized!");
    }
    return io;
};

const emitProjectEvent = (projectId, event, payload) => {
    if (!io) return;
    io.to(`project_${projectId}`).emit(event, payload);
};

const evictUserFromOrg = async (userId, orgId) => {
    if (!io) return;
    const projects = await Project.find({ orgId }).select('_id').lean();
    const sockets = await io.in(`user_${userId}`).fetchSockets();
    for (const s of sockets) {
        s.leave(`org_${orgId}`);
        for (const p of projects) {
            s.leave(`project_${p._id.toString()}`);
        }
    }
};

module.exports = { initSocket, getIo, emitProjectEvent, evictUserFromOrg };
