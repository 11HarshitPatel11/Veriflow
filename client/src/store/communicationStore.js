import { create } from 'zustand';
import api from '../services/api';
import { getSocket } from '../lib/socket';

const useCommunicationStore = create((set, get) => ({
    activeTab: 'channels', // 'channels', 'dm', 'announcements'
    activeItem: null, // channelId or conversationId
    
    channels: [],
    conversations: [],
    announcements: [],
    messages: [],
    unreadCounts: {}, // { [id]: count }

    setTab: (tab) => set({ activeTab: tab, activeItem: null, messages: [] }),
    setActiveItem: (item) => set((state) => ({ 
        activeItem: item,
        unreadCounts: { ...state.unreadCounts, [item]: 0 } 
    })),
    
    fetchChannels: async () => {
        try {
            const res = await api.get('/communication/channels');
            set({ channels: res.data });
            const socket = getSocket();
            if (socket) {
                res.data.forEach(c => socket.emit('join_channel', c._id));
            }
        } catch (err) {
            console.error('Error fetching channels', err);
        }
    },

    fetchMessages: async (channelId) => {
        try {
            const res = await api.get(`/communication/channels/${channelId}/messages`);
            set({ messages: res.data });
        } catch (err) {
            console.error('Error fetching messages', err);
        }
    },

    addMessage: (message) => {
        set((state) => {
            const exists = state.messages.some(m => m._id === message._id);
            if (exists) return state;
            
            const isCurrent = state.activeItem === message.channelId || state.activeItem === message.conversationId;
            if (isCurrent) {
                return { messages: [...state.messages, message] };
            } else {
                const targetId = message.channelId || message.conversationId;
                if (!targetId) return state;
                return {
                    unreadCounts: { ...state.unreadCounts, [targetId]: (state.unreadCounts[targetId] || 0) + 1 }
                };
            }
        });
    },
    
    fetchConversations: async () => {
        try {
            const res = await api.get('/communication/dm');
            set({ conversations: res.data });
            const socket = getSocket();
            if (socket) {
                res.data.forEach(dm => socket.emit('join_conversation', dm._id));
            }
        } catch (err) {
            console.error('Error fetching dm', err);
        }
    },

    fetchDMMessages: async (conversationId) => {
        try {
            const res = await api.get(`/communication/dm/${conversationId}/messages`);
            set({ messages: res.data });
        } catch (err) {
            console.error('Error fetching dm messages', err);
        }
    },

    sendMessage: async (content) => {
        const { activeTab, activeItem } = get();
        if (!activeItem) return;
        
        try {
            const url = activeTab === 'channels' 
                ? `/communication/channels/${activeItem}/messages`
                : `/communication/dm/${activeItem}/messages`;

            const res = await api.post(url, { content });
            get().addMessage(res.data);
        } catch (err) {
            console.error('Send message failed', err);
        }
    },

    fetchAnnouncements: async () => {
        try {
            const res = await api.get('/communication/announcements');
            set({ announcements: res.data });
        } catch (err) {
            console.error('Error fetching announcements', err);
        }
    },

    createAnnouncement: async (title, content, priority) => {
        try {
            const res = await api.post('/communication/announcements', { title, content, priority });
            set((state) => ({ announcements: [res.data, ...state.announcements] }));
            return res.data;
        } catch (err) {
            console.error('Error creating announcement', err);
            throw err;
        }
    },

    createChannel: async (name, description, type) => {
        try {
            const res = await api.post('/communication/channels', { name, description, type });
            set((state) => ({ channels: [...state.channels, res.data] }));
            return res.data;
        } catch (err) {
            console.error('Error creating channel', err);
            throw err;
        }
    },

    createConversation: async (userId) => {
        try {
            const res = await api.post(`/communication/dm/user/${userId}`, {});
            set((state) => {
                const exists = state.conversations.find(c => c._id === res.data._id);
                if (!exists) {
                    return { conversations: [res.data, ...state.conversations] };
                }
                return state;
            });
            return res.data;
        } catch (err) {
            console.error('Error creating conversation', err);
            throw err;
        }
    }
}));

export default useCommunicationStore;
