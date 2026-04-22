import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

// Add request interceptor to include token and org-id
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    const orgId = localStorage.getItem('orgId');

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    if (orgId) {
        config.headers['x-org-id'] = orgId;
    }

    return config;
});

// Add response interceptor to handle errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('orgId');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export default api;
