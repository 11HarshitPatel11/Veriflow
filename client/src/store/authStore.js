import { create } from 'zustand';
import api from '../services/api';

const useAuthStore = create((set) => ({
    user: null,
    orgId: localStorage.getItem('orgId') || null,
    token: localStorage.getItem('token') || null,
    isLoading: true,

    login: async (email, password) => {
        const { data } = await api.post('/auth/login', { email, password });
        set({ user: data, token: data.token });
        localStorage.setItem('token', data.token);

        // Pick first organization by default if available
        if (data.organizations?.length > 0) {
            const defaultOrgId = data.organizations[0].orgId._id;
            set({ orgId: defaultOrgId });
            localStorage.setItem('orgId', defaultOrgId);
        }
    },

    register: async (name, email, password, orgName, role) => {
        const { data } = await api.post('/auth/register', { name, email, password, orgName, role });
        set({ user: data, token: data.token });
        localStorage.setItem('token', data.token);

        if (data.organizations?.length > 0) {
            const defaultOrgId = data.organizations[0].orgId._id;
            set({ orgId: defaultOrgId });
            localStorage.setItem('orgId', defaultOrgId);
        }
    },

    logout: () => {
        set({ user: null, token: null, orgId: null });
        localStorage.removeItem('token');
        localStorage.removeItem('orgId');
    },

    setOrg: (orgId) => {
        set({ orgId });
        localStorage.setItem('orgId', orgId);
    },

    checkAuth: async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                set({ isLoading: false });
                return;
            }
            const { data } = await api.get('/auth/me');
            set({ user: data, isLoading: false });
        } catch (error) {
            set({ user: null, token: null, isLoading: false });
        }
    },
}));

export default useAuthStore;
