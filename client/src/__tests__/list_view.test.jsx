import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    parseTaskFiltersFromParams,
    writeTaskFiltersToParams,
} from '../utils/taskflowHelpers';
import { TaskListView } from '../components/taskflow/TaskListView';

vi.mock('../hooks/useActiveOrg', () => ({
    default: () => ({ orgId: 'org1', role: 'ADMIN', hasRole: (...r) => r.includes('ADMIN') }),
}));

describe('TaskFlow STEP 4: List View & URL-Synced Filters', () => {
    it('syncs task filters cleanly to and from URLSearchParams', () => {
        const init = new URLSearchParams('tab=list');
        const next = writeTaskFiltersToParams(init, {
            statuses: ['todo', 'in_progress'],
            priority: 'high',
            isBlocked: true,
            q: 'gateway',
            sort: 'dueDate',
        });

        expect(next.get('tab')).toBe('list');
        expect(next.get('statuses')).toBe('todo,in_progress');
        expect(next.get('isBlocked')).toBe('true');

        const parsed = parseTaskFiltersFromParams(next);
        expect(parsed).toEqual({
            statuses: ['todo', 'in_progress'],
            assigneeId: '',
            priority: 'high',
            label: '',
            isBlocked: true,
            dueBefore: '',
            q: 'gateway',
            sort: 'dueDate',
        });
    });

    it('renders dense table columns, sticky header, and task row data', () => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        qc.setQueryData(
            ['tasks', 'p1', { sort: 'order', limit: 50 }],
            {
                tasks: [
                    {
                        _id: 't1',
                        projectId: 'p1',
                        number: 101,
                        title: 'Audit endpoint',
                        status: 'in_review',
                        priority: 'high',
                        labels: ['security'],
                        blockedBy: ['b1', 'b2'],
                        isBlocked: true,
                        order: 'a0',
                        version: 1,
                    },
                ],
                nextCursor: 't1',
            }
        );

        const html = renderToString(
            <QueryClientProvider client={qc}>
                <MemoryRouter initialEntries={['/projects/p1?tab=list']}>
                    <TaskListView
                        projectId="p1"
                        projectKey="TF"
                        orgUsers={[]}
                        onOpenTask={() => {}}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        );

        const text = html.replace(/<!-- -->/g, '');
        expect(text).toContain('TF-101');
        expect(text).toContain('Audit endpoint');
        expect(text).toContain('sticky top-0');
        expect(text).toContain('Load 50 more');
    });
});
