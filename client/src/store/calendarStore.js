import { create } from 'zustand';
import api from '../services/api';

const useCalendarStore = create((set) => ({
    events: [],
    loading: false,

    fetchEvents: async (startTime, endTime) => {
        set({ loading: true });
        try {
            const params = {};
            if (startTime) params.startTime = startTime;
            if (endTime) params.endTime = endTime;
            const res = await api.get('/calendar', { params });
            set({ events: res.data, loading: false });
        } catch (error) {
            console.error('Error fetching events:', error);
            set({ loading: false });
        }
    },

    createEvent: async (eventData) => {
        try {
            const res = await api.post('/calendar', eventData);
            set((state) => ({ events: [...state.events, res.data.event] }));
            return res.data;
        } catch (error) {
            console.error('Error creating event:', error);
            throw error;
        }
    },

    updateEventStatus: async (id, status) => {
        try {
            const res = await api.put(`/calendar/${id}/status`, { status });
            set((state) => ({
                events: state.events.map(ev => ev._id === id ? res.data : ev)
            }));
            return res.data;
        } catch (error) {
            console.error('Error updating event status:', error);
            throw error;
        }
    },

    deleteEvent: async (id) => {
        try {
            await api.delete(`/calendar/${id}`);
            set((state) => ({
                events: state.events.filter(ev => ev._id !== id)
            }));
        } catch (error) {
            console.error('Error deleting event:', error);
            throw error;
        }
    }
}));

export default useCalendarStore;
