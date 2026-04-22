const socketIo = require('socket.io');
const jwt = require('jsonwebtoken');

let io;

const initSocket = (server) => {
    io = socketIo(server, {
        cors: {
            origin: process.env.APP_URL || 'http://localhost:5173',
            methods: ['GET', 'POST']
        }
    });

    // Authentication Middleware
    io.use((socket, next) => {
        const token = socket.handshake.auth.token;
        if (!token) {
            return next(new Error('Authentication error'));
        }
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.user = decoded; // { id, role, orgId, ... }
            next();
        } catch (err) {
            next(new Error('Authentication error'));
        }
    });

    io.on('connection', (socket) => {
        console.log(`User connected: ${socket.user.id} in org: ${socket.user.orgId}`);

        // Join personal room for direct messages & notifications
        socket.join(`user_${socket.user.id}`);
        // Join org room for global announcements
        socket.join(`org_${socket.user.orgId}`);

        // Join specific channels
        socket.on('join_channel', (channelId) => {
            socket.join(`channel_${channelId}`);
            console.log(`User ${socket.user.id} joined channel ${channelId}`);
        });

        socket.on('leave_channel', (channelId) => {
            socket.leave(`channel_${channelId}`);
        });

        // Typing indicators
        socket.on('typing_start', ({ channelId, conversationId }) => {
            if (channelId) {
                socket.to(`channel_${channelId}`).emit('user_typing', { userId: socket.user.id, channelId });
            } else if (conversationId) {
                socket.to(`conversation_${conversationId}`).emit('user_typing', { userId: socket.user.id, conversationId });
            }
        });

        socket.on('typing_end', ({ channelId, conversationId }) => {
            if (channelId) {
                socket.to(`channel_${channelId}`).emit('user_stopped_typing', { userId: socket.user.id, channelId });
            } else if (conversationId) {
                socket.to(`conversation_${conversationId}`).emit('user_stopped_typing', { userId: socket.user.id, conversationId });
            }
        });

        // Conversations room
        socket.on('join_conversation', (conversationId) => {
             socket.join(`conversation_${conversationId}`);
        });

        socket.on('disconnect', () => {
            console.log(`User disconnected: ${socket.user.id}`);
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

module.exports = { initSocket, getIo };
