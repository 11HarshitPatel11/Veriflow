import { io } from 'socket.io-client';
import { getInMemoryToken } from '../services/api';

const SOCKET_URL = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000';

let socket;

export const initSocket = (token) => {
    const authToken = token || getInMemoryToken();
    if (!socket) {
        socket = io(SOCKET_URL, {
            auth: { token: authToken }
        });
    } else if (authToken) {
        socket.auth = { token: authToken };
    }
    return socket;
};

export const updateSocketToken = (newToken) => {
    if (socket) {
        socket.auth = { token: newToken };
        if (!socket.connected) {
            socket.connect();
        }
    }
};

export const getSocket = () => {
    return socket;
};

export const disconnectSocket = () => {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
};
