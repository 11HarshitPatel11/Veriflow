import { create } from 'zustand';
import api from '../services/api';

const resolveActiveOrgId = (userData) => {
    if (!userData || !Array.isArray(userData.organizations) || userData.organizations.length === 0) {
        return null;
    }
    const storedOrgId = localStorage.getItem('orgId');
    const matchingOrg = userData.organizations.find(o => {
        const id = (o.orgId?._id || o.orgId)?.toString();
        return id && storedOrgId && id === storedOrgId.toString();
    });
    if (matchingOrg) {
        const matchedId = (matchingOrg.orgId?._id || matchingOrg.orgId).toString();
        return matchedId;
    }
    const firstOrgId = (userData.organizations[0].orgId?._id || userData.organizations[0].orgId)?.toString();
    return firstOrgId || null;
};

const useAuthStore = create((set) => ({
    user: null,
    orgId: localStorage.getItem('orgId') || null,
    token: localStorage.getItem('token') || null,
    isLoading: true,

    login: async (email, password) => {
        const { data } = await api.post('/auth/login', { email, password });
        localStorage.setItem('token', data.token);

        const activeOrgId = resolveActiveOrgId(data);
        if (activeOrgId) {
            localStorage.setItem('orgId', activeOrgId);
        } else {
            localStorage.removeItem('orgId');
        }

        set({ user: data, token: data.token, orgId: activeOrgId });
    },

    register: async (name, email, password, orgName) => {
        const payload = { name, email, password };
        if (orgName && orgName.trim()) {
            payload.orgName = orgName.trim();
        }
        const { data } = await api.post('/auth/register', payload);
        localStorage.setItem('token', data.token);

        const activeOrgId = resolveActiveOrgId(data);
        if (activeOrgId) {
            localStorage.setItem('orgId', activeOrgId);
        } else {
            localStorage.removeItem('orgId');
        }

        set({ user: data, token: data.token, orgId: activeOrgId });
    },

    logout: () => {
        set({ user: null, token: null, orgId: null });
        localStorage.removeItem('token');
        localStorage.removeItem('orgId');
    },

    setOrg: (orgId) => {
        if (orgId) {
            localStorage.setItem('orgId', orgId.toString());
            set({ orgId: orgId.toString() });
        } else {
            localStorage.removeItem('orgId');
            set({ orgId: null });
        }
    },

    checkAuth: async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                set({ user: null, token: null, orgId: null, isLoading: false });
                return;
            }
            const { data } = await api.get('/auth/me');
            const activeOrgId = resolveActiveOrgId(data);
            if (activeOrgId) {
                localStorage.setItem('orgId', activeOrgId);
            } else {
                localStorage.removeItem('orgId');
            }
            set({ user: data, orgId: activeOrgId, isLoading: false });
        } catch {
            localStorage.removeItem('token');
            localStorage.removeItem('orgId');
            set({ user: null, token: null, orgId: null, isLoading: false });
        }
    },
}));

export default useAuthStore;
