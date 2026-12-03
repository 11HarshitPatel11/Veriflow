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
    loadingLists: false,
    loadingMessages: false,
    error: null,

    setTab: (tab) => set({ activeTab: tab, activeItem: null, messages: [], error: null }),
    setActiveItem: (item) =>
        set((state) => ({
            activeItem: item,
            error: null,
            unreadCounts: { ...state.unreadCounts, [item]: 0 },
        })),

    fetchChannels: async () => {
        set({ loadingLists: true, error: null });
        try {
            const res = await api.get('/communication/channels');
            set({ channels: res.data || [], loadingLists: false });
            const socket = getSocket();
            if (socket && Array.isArray(res.data)) {
                res.data.forEach((c) => socket.emit('join_channel', c._id));
            }
        } catch (err) {
            set({
                error: err.response?.data?.message || 'Unable to load communication channels.',
                loadingLists: false,
            });
        }
    },

    fetchMessages: async (channelId) => {
        set({ loadingMessages: true, error: null });
        try {
            const res = await api.get(`/communication/channels/${channelId}/messages`);
            set({ messages: res.data || [], loadingMessages: false });
        } catch (err) {
            set({
                error: err.response?.data?.message || 'Unable to load channel messages.',
                loadingMessages: false,
            });
        }
    },

    addMessage: (message) => {
        set((state) => {
            const exists = state.messages.some((m) => m._id === message._id);
            if (exists) return state;

            const isCurrent =
                state.activeItem === message.channelId ||
                state.activeItem === message.conversationId;
            if (isCurrent) {
                return { messages: [...state.messages, message] };
            }
            const targetId = message.channelId || message.conversationId;
            if (!targetId) return state;
            return {
                unreadCounts: {
                    ...state.unreadCounts,
                    [targetId]: (state.unreadCounts[targetId] || 0) + 1,
                },
            };
        });
    },

    fetchConversations: async () => {
        try {
            const res = await api.get('/communication/dm');
            set({ conversations: res.data || [] });
            const socket = getSocket();
            if (socket && Array.isArray(res.data)) {
                res.data.forEach((dm) => socket.emit('join_conversation', dm._id));
            }
        } catch (err) {
            set({
                error: err.response?.data?.message || 'Unable to load direct messages.',
            });
        }
    },

    fetchDMMessages: async (conversationId) => {
        set({ loadingMessages: true, error: null });
        try {
            const res = await api.get(`/communication/dm/${conversationId}/messages`);
            set({ messages: res.data || [], loadingMessages: false });
        } catch (err) {
            set({
                error: err.response?.data?.message || 'Unable to load conversation messages.',
                loadingMessages: false,
            });
        }
    },

    sendMessage: async (content) => {
        const { activeTab, activeItem } = get();
        if (!activeItem) return;

        const url =
            activeTab === 'channels'
                ? `/communication/channels/${activeItem}/messages`
                : `/communication/dm/${activeItem}/messages`;

        const res = await api.post(url, { content });
        get().addMessage(res.data);
    },

    fetchAnnouncements: async () => {
        try {
            const res = await api.get('/communication/announcements');
            set({ announcements: res.data || [] });
        } catch (err) {
            set({
                error: err.response?.data?.message || 'Unable to load announcements.',
            });
        }
    },

    createAnnouncement: async (title, content, priority) => {
        const res = await api.post('/communication/announcements', { title, content, priority });
        set((state) => ({ announcements: [res.data, ...state.announcements] }));
        return res.data;
    },

    createChannel: async (name, description, type) => {
        const res = await api.post('/communication/channels', { name, description, type });
        set((state) => ({ channels: [...state.channels, res.data] }));
        return res.data;
    },

    createConversation: async (userId) => {
        const res = await api.post(`/communication/dm/user/${userId}`, {});
        set((state) => {
            const exists = state.conversations.find((c) => c._id === res.data._id);
            if (!exists) {
                return { conversations: [res.data, ...state.conversations] };
            }
            return state;
        });
        return res.data;
    },
}));

export default useCommunicationStore;
