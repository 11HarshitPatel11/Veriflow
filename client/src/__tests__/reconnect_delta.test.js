import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import {
    taskKeys,
    isDeltaSyncEnabled,
    mergeDeltaTasks,
} from '../services/tasks.api';

describe('TaskFlow Gaps STEP 4: Socket Reconnect Delta Sync', () => {
    let qc;

    beforeEach(() => {
        qc = new QueryClient();
    });

    it('isDeltaSyncEnabled defaults to false and enables only when VITE_SOCKET_DELTA_SYNC="true"', () => {
        expect(isDeltaSyncEnabled(undefined)).toBe(false);
        expect(isDeltaSyncEnabled('false')).toBe(false);
        expect(isDeltaSyncEnabled('true')).toBe(true);
    });

    it('mergeDeltaTasks updates only the 3 changed tasks in cache and leaves others untouched', () => {
        const key = taskKeys.tasks('p1', {});
        const initialTasks = [1, 2, 3, 4, 5].map((n) => ({
            _id: `t${n}`,
            projectId: 'p1',
            number: n,
            title: `Task ${n}`,
            status: 'todo',
            version: 1,
            order: `a${n}`,
        }));
        qc.setQueryData(key, { tasks: initialTasks, nextCursor: null });

        // Empty delta -> noop
        expect(mergeDeltaTasks(qc, 'p1', [])).toBe('noop');

        // 3 updated tasks -> only those 3 are updated in cache
        const delta3 = [
            { ...initialTasks[0], title: 'Task 1 updated', version: 2 },
            { ...initialTasks[2], status: 'in_progress', version: 2 },
            { ...initialTasks[4], title: 'Task 5 updated', version: 2 },
        ];
        const mode = mergeDeltaTasks(qc, 'p1', delta3);
        expect(mode).toBe('merged');

        const cached = qc.getQueryData(key).tasks;
        expect(cached[0].title).toBe('Task 1 updated');
        expect(cached[1].title).toBe('Task 2'); // untouched
        expect(cached[1].version).toBe(1);
        expect(cached[2].status).toBe('in_progress');
        expect(cached[3].title).toBe('Task 4'); // untouched
        expect(cached[4].title).toBe('Task 5 updated');
    });

    it('mergeDeltaTasks falls back to full invalidation when > 10 tasks changed', () => {
        const spy = vi.spyOn(qc, 'invalidateQueries');
        const many = Array.from({ length: 11 }, (_, i) => ({
            _id: `t${i}`,
            projectId: 'p1',
            version: 2,
        }));
        const mode = mergeDeltaTasks(qc, 'p1', many);
        expect(mode).toBe('invalidated');
        expect(spy).toHaveBeenCalledWith({ queryKey: ['tasks', 'p1'] });
    });
});
