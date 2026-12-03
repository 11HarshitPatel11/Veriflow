import { create } from 'zustand';
import api from '../services/api';

const useCalendarStore = create((set) => ({
    events: [],
    loading: false,
    error: null,

    fetchEvents: async (startTime, endTime) => {
        set({ loading: true, error: null });
        try {
            const params = {};
            if (startTime) params.startTime = startTime;
            if (endTime) params.endTime = endTime;
            const res = await api.get('/calendar', { params });
            set({ events: res.data || [], loading: false });
        } catch (err) {
            set({
                error: err.response?.data?.message || 'Unable to load calendar events.',
                loading: false,
            });
        }
    },

    createEvent: async (eventData) => {
        const res = await api.post('/calendar', eventData);
        const created = res.data?.event || res.data;
        if (created) {
            set((state) => ({ events: [...state.events, created] }));
        }
        return res.data;
    },

    updateEventStatus: async (id, status) => {
        const res = await api.put(`/calendar/${id}/status`, { status });
        set((state) => ({
            events: state.events.map((ev) => (ev._id === id ? res.data : ev)),
        }));
        return res.data;
    },

    deleteEvent: async (id) => {
        await api.delete(`/calendar/${id}`);
        set((state) => ({
            events: state.events.filter((ev) => ev._id !== id),
        }));
    },
}));

export default useCalendarStore;
