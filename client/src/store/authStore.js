import { create } from 'zustand';
import api, { refreshClient, setInMemoryToken } from '../services/api';
import { updateSocketToken } from '../lib/socket';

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
        return (matchingOrg.orgId?._id || matchingOrg.orgId).toString();
    }
    const firstOrgId = (userData.organizations[0].orgId?._id || userData.organizations[0].orgId)?.toString();
    return firstOrgId || null;
};

const useAuthStore = create((set) => ({
    user: null,
    token: null, // IN-MEMORY ONLY
    orgId: localStorage.getItem('orgId') || null, // UI preference only
    isLoading: true,

    setToken: (token) => {
        setInMemoryToken(token);
        set({ token });
        updateSocketToken(token);
    },

    setUser: (user) => {
        const activeOrgId = resolveActiveOrgId(user);
        if (activeOrgId) {
            localStorage.setItem('orgId', activeOrgId);
        } else {
            localStorage.removeItem('orgId');
        }
        set({ user, orgId: activeOrgId });
    },

    login: async (email, password) => {
        const { data } = await api.post('/auth/login', { email, password });
        setInMemoryToken(data.token);
        updateSocketToken(data.token);

        const userData = data.user || data;
        const activeOrgId = resolveActiveOrgId(userData);
        if (activeOrgId) {
            localStorage.setItem('orgId', activeOrgId);
        } else {
            localStorage.removeItem('orgId');
        }

        set({ user: userData, token: data.token, orgId: activeOrgId });
        return data;
    },

    register: async (name, email, password, orgName) => {
        const payload = { name, email, password };
        if (orgName && orgName.trim()) {
            payload.orgName = orgName.trim();
        }
        const { data } = await api.post('/auth/register', payload);
        setInMemoryToken(data.token);
        updateSocketToken(data.token);

        const userData = data.user || data;
        const activeOrgId = resolveActiveOrgId(userData);
        if (activeOrgId) {
            localStorage.setItem('orgId', activeOrgId);
        } else {
            localStorage.removeItem('orgId');
        }

        set({ user: userData, token: data.token, orgId: activeOrgId });
        return data;
    },

    logout: async () => {
        try {
            await api.post('/auth/logout');
        } catch {
            // Ignore error during logout
        } finally {
            setInMemoryToken(null);
            updateSocketToken(null);
            localStorage.removeItem('orgId');
            set({ user: null, token: null, orgId: null });
        }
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
            // Restore session via httpOnly cookie on boot
            const { data } = await refreshClient.post('/auth/refresh');
            const token = data.token;
            setInMemoryToken(token);
            updateSocketToken(token);

            const userData = data.user || data;
            const activeOrgId = resolveActiveOrgId(userData);
            if (activeOrgId) {
                localStorage.setItem('orgId', activeOrgId);
            } else {
                localStorage.removeItem('orgId');
            }

            set({ user: userData, token, orgId: activeOrgId, isLoading: false });
        } catch {
            setInMemoryToken(null);
            updateSocketToken(null);
            set({ user: null, token: null, orgId: null, isLoading: false });
        }
    },
}));

// Listen for global auth events dispatched by axios interceptors
if (typeof window !== 'undefined') {
    window.addEventListener('orbit:token:refreshed', (e) => {
        const { token, user } = e.detail;
        if (token) {
            useAuthStore.getState().setToken(token);
            if (user) {
                useAuthStore.getState().setUser(user);
            }
        }
    });

    window.addEventListener('orbit:auth:logout', () => {
        useAuthStore.getState().logout();
    });
}

export default useAuthStore;
