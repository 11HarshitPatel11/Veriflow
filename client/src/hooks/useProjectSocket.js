import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { initSocket } from '../lib/socket';
import useAuthStore from '../store/authStore';
import {
    isDeltaSyncEnabled,
    listTasks,
    mergeDeltaTasks,
    mergeSocketTaskEvent,
} from '../services/tasks.api';

export function useProjectSocket(projectId) {
    const queryClient = useQueryClient();
    const { token } = useAuthStore();
    const [connected, setConnected] = useState(false);
    const lastFetchedAtRef = useRef(new Date().toISOString());
    const hasConnectedOnceRef = useRef(false);

    useEffect(() => {
        if (!projectId || !token) return;

        const socket = initSocket(token);
        lastFetchedAtRef.current = new Date().toISOString();

        const joinRoom = () => {
            setConnected(true);
            socket.emit('join_project', { projectId });
        };

        const handleDisconnect = () => {
            setConnected(false);
        };

        const handleConnect = async () => {
            const isReconnect = hasConnectedOnceRef.current;
            hasConnectedOnceRef.current = true;
            joinRoom();

            if (!isReconnect) return;

            if (isDeltaSyncEnabled()) {
                try {
                    const since = lastFetchedAtRef.current;
                    const res = await listTasks(projectId, { updatedAfter: since });
                    lastFetchedAtRef.current = new Date().toISOString();
                    mergeDeltaTasks(queryClient, projectId, res.tasks || []);
                } catch {
                    queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
                }
            } else {
                queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
                lastFetchedAtRef.current = new Date().toISOString();
            }
        };

        const onCreated = (payload) => {
            lastFetchedAtRef.current = new Date().toISOString();
            mergeSocketTaskEvent(queryClient, projectId, 'task_created', payload);
        };
        const onUpdated = (payload) => {
            lastFetchedAtRef.current = new Date().toISOString();
            mergeSocketTaskEvent(queryClient, projectId, 'task_updated', payload);
        };
        const onMoved = (payload) => {
            lastFetchedAtRef.current = new Date().toISOString();
            mergeSocketTaskEvent(queryClient, projectId, 'task_moved', payload);
        };
        const onDeleted = (payload) => {
            lastFetchedAtRef.current = new Date().toISOString();
            mergeSocketTaskEvent(queryClient, projectId, 'task_deleted', payload);
        };

        if (socket.connected) {
            hasConnectedOnceRef.current = true;
            joinRoom();
        }

        socket.on('connect', handleConnect);
        socket.on('disconnect', handleDisconnect);
        socket.on('task_created', onCreated);
        socket.on('task_updated', onUpdated);
        socket.on('task_moved', onMoved);
        socket.on('task_deleted', onDeleted);

        return () => {
            socket.emit('leave_project', { projectId });
            socket.off('connect', handleConnect);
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
