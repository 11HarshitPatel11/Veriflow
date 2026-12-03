import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import {
    taskKeys,
    applyOptimisticTaskMove,
    mergeSocketTaskEvent,
} from '../services/tasks.api';

describe('TaskFlow STEP 1: API Layer, Query Keys, Optimistic Move & Socket Merge', () => {
    let qc;

    beforeEach(() => {
        qc = new QueryClient();
    });

    it('exposes exact canonical query keys', () => {
        expect(taskKeys.projects()).toEqual(['projects']);
        expect(taskKeys.project('p1')).toEqual(['project', 'p1']);
        expect(taskKeys.tasks('p1', { status: 'todo' })).toEqual(['tasks', 'p1', { status: 'todo' }]);
        expect(taskKeys.task('t1')).toEqual(['task', 't1']);
        expect(taskKeys.blockerGraph('p1')).toEqual(['blocker-graph', 'p1']);
        expect(taskKeys.workload()).toEqual(['workload']);
        expect(taskKeys.taskComments('t1')).toEqual(['task-comments', 't1']);
    });

    it('applyOptimisticTaskMove updates status and rolls back cleanly with snapshot', () => {
        const key = taskKeys.tasks('p1', {});
        const initial = {
            tasks: [
                { _id: 't1', projectId: 'p1', status: 'todo', order: 'a0', version: 1, title: 'One' },
                { _id: 't2', projectId: 'p1', status: 'backlog', order: 'a0', version: 1, title: 'Two' },
            ],
            nextCursor: null,
        };
        qc.setQueryData(key, initial);

        const snapshot = applyOptimisticTaskMove(qc, 'p1', {
            taskId: 't1',
            toStatus: 'in_progress',
        });

        const updated = qc.getQueryData(key);
        expect(updated.tasks.find((t) => t._id === 't1').status).toBe('in_progress');
        expect(snapshot.length).toBe(1);

        // Rollback restores original state
        snapshot.forEach(([qKey, data]) => qc.setQueryData(qKey, data));
        expect(qc.getQueryData(key).tasks.find((t) => t._id === 't1').status).toBe('todo');
    });

    it('mergeSocketTaskEvent patches cached task and discards stale version events', () => {
        const key = taskKeys.tasks('p1', {});
        qc.setQueryData(key, {
            tasks: [
                { _id: 't1', projectId: 'p1', status: 'todo', order: 'a0', version: 3, title: 'Card' },
            ],
            nextCursor: null,
        });

        // Stale version (2 < 3) must be discarded
        mergeSocketTaskEvent(qc, 'p1', 'task_moved', {
            taskId: 't1',
            projectId: 'p1',
            version: 2,
            status: 'backlog',
            order: 'a0',
        });
        expect(qc.getQueryData(key).tasks[0].status).toBe('todo');
        expect(qc.getQueryData(key).tasks[0].version).toBe(3);

        // Newer version (4 > 3) patches in place
        mergeSocketTaskEvent(qc, 'p1', 'task_moved', {
            taskId: 't1',
            projectId: 'p1',
            version: 4,
            status: 'in_review',
            order: 'a5',
        });
        expect(qc.getQueryData(key).tasks[0].status).toBe('in_review');
        expect(qc.getQueryData(key).tasks[0].version).toBe(4);
        expect(qc.getQueryData(key).tasks[0].order).toBe('a5');

        // task_deleted removes task from cache
        mergeSocketTaskEvent(qc, 'p1', 'task_deleted', {
            taskId: 't1',
            projectId: 'p1',
            version: 5,
        });
        expect(qc.getQueryData(key).tasks).toHaveLength(0);
    });
});
