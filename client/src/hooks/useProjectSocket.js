import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { initSocket } from '../lib/socket';
import useAuthStore from '../store/authStore';
import { mergeSocketTaskEvent } from '../services/tasks.api';

export function useProjectSocket(projectId) {
    const queryClient = useQueryClient();
    const { token } = useAuthStore();
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        if (!projectId || !token) return;

        const socket = initSocket(token);

        const joinRoom = () => {
            setConnected(true);
            socket.emit('join_project', { projectId });
        };

        const handleDisconnect = () => {
            setConnected(false);
        };

        const handleReconnect = () => {
            joinRoom();
            queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
        };

        const onCreated = (payload) =>
            mergeSocketTaskEvent(queryClient, projectId, 'task_created', payload);
        const onUpdated = (payload) =>
            mergeSocketTaskEvent(queryClient, projectId, 'task_updated', payload);
        const onMoved = (payload) =>
            mergeSocketTaskEvent(queryClient, projectId, 'task_moved', payload);
        const onDeleted = (payload) =>
            mergeSocketTaskEvent(queryClient, projectId, 'task_deleted', payload);

        if (socket.connected) {
            joinRoom();
        }

        socket.on('connect', handleReconnect);
        socket.on('disconnect', handleDisconnect);
        socket.on('task_created', onCreated);
        socket.on('task_updated', onUpdated);
        socket.on('task_moved', onMoved);
        socket.on('task_deleted', onDeleted);

        return () => {
            socket.emit('leave_project', { projectId });
            socket.off('connect', handleReconnect);
            socket.off('disconnect', handleDisconnect);
            socket.off('task_created', onCreated);
            socket.off('task_updated', onUpdated);
            socket.off('task_moved', onMoved);
            socket.off('task_deleted', onDeleted);
        };
    }, [projectId, token, queryClient]);

    return { connected };
}

export default useProjectSocket;
