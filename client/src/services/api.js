import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

let inMemoryToken = null;

export const setInMemoryToken = (token) => {
    inMemoryToken = token;
};

export const getInMemoryToken = () => inMemoryToken;

// Axios instance for authenticated API requests
const api = axios.create({
    baseURL,
    withCredentials: true,
    headers: {
        'X-Requested-With': 'XMLHttpRequest'
    }
});

// Dedicated raw axios instance for refreshing to bypass interceptor loops
export const refreshClient = axios.create({
    baseURL,
    withCredentials: true,
    headers: {
        'X-Requested-With': 'XMLHttpRequest'
    }
});

// Single-flight refresh state
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
    failedQueue.forEach(prom => {
        if (error) {
            prom.reject(error);
        } else {
            prom.resolve(token);
        }
    });
    failedQueue = [];
};

// Request interceptor: attach in-memory token and x-org-id
api.interceptors.request.use((config) => {
    if (inMemoryToken) {
        config.headers.Authorization = `Bearer ${inMemoryToken}`;
    }

    const orgId = typeof localStorage !== 'undefined' ? localStorage.getItem('orgId') : null;
    if (orgId) {
        config.headers['x-org-id'] = orgId;
    }

    if (!config.headers['X-Requested-With']) {
        config.headers['X-Requested-With'] = 'XMLHttpRequest';
    }

    return config;
});

// Response interceptor: single-flight refresh on 401 with concurrent request queuing
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        if (!error.response || error.response.status !== 401) {
            return Promise.reject(error);
        }

        const url = originalRequest?.url || '';
        if (url.includes('/auth/login') || url.includes('/auth/refresh') || originalRequest?._retry) {
            return Promise.reject(error);
        }

        if (isRefreshing) {
            return new Promise((resolve, reject) => {
                failedQueue.push({ resolve, reject });
            })
                .then((token) => {
                    originalRequest.headers.Authorization = `Bearer ${token}`;
                    return api(originalRequest);
                })
                .catch((err) => Promise.reject(err));
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
            const { data } = await refreshClient.post('/auth/refresh');
            const newToken = data.token;
            setInMemoryToken(newToken);

            // Notify socket and other listeners
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('orbit:token:refreshed', { detail: { token: newToken, user: data.user || data } }));
            }

            processQueue(null, newToken);

            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return api(originalRequest);
        } catch (refreshErr) {
            processQueue(refreshErr, null);
            setInMemoryToken(null);
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('orbit:auth:logout'));
            }
            return Promise.reject(refreshErr);
        } finally {
            isRefreshing = false;
        }
    }
);

export default api;
