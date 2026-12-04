import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { KanbanBoard } from '../components/taskflow/KanbanBoard';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: { users: [] } }),
    },
}));

describe('TaskFlow STEP 3: Kanban Board', () => {
    it('renders 5 columns and task cards with key, blocked badge, and overdue coral due date', () => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        qc.setQueryData(['tasks', 'p1', {}], {
            tasks: [
                {
                    _id: 't1',
                    projectId: 'p1',
                    number: 142,
                    title: 'Login UI',
                    status: 'todo',
                    priority: 'urgent',
                    labels: ['frontend'],
                    estimateHours: 4,
                    dueDate: '2020-01-01T00:00:00.000Z',
                    isBlocked: true,
                    blockedBy: ['b1'],
                    order: 'a0',
                    version: 1,
                },
            ],
            nextCursor: null,
        });

        const html = renderToString(
            <QueryClientProvider client={qc}>
                <KanbanBoard
                    projectId="p1"
                    projectKey="TF"
                    orgUsers={[]}
                    onOpenTask={() => {}}
                />
            </QueryClientProvider>
        );

        const text = html.replace(/<!-- -->/g, '');
        expect(text).toContain('Backlog');
        expect(text).toContain('Todo');
        expect(text).toContain('In Progress');
        expect(text).toContain('In Review');
        expect(text).toContain('Done');
        expect(text).toContain('TF-142');
        expect(text).toContain('Login UI');
        expect(text).toContain('Blocked');
        expect(text).toContain('text-pill-coral-text');
    });
});
