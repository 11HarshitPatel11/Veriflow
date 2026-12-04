import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TaskCard } from '../components/taskflow/TaskCard';
import { TaskListView } from '../components/taskflow/TaskListView';
import { TaskDetailDrawer } from '../components/taskflow/TaskDetailDrawer';

vi.mock('../store/authStore', () => ({
    default: () => ({ user: { _id: 'u1', name: 'Avery', role: 'ADMIN' }, orgId: 'o1' }),
}));

vi.mock('../hooks/useActiveOrg', () => ({
    default: () => ({ orgId: 'o1', role: 'ADMIN', hasRole: () => true }),
}));

vi.mock('../context/AuthContext', () => ({
    useAuth: () => ({ user: { _id: 'u1', name: 'Avery', role: 'ADMIN' } }),
}));

vi.mock('../context/ToastContext', () => ({
    useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

vi.mock('../services/tasks.api', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        useTaskQuery: (id) => ({
            data: id
                ? {
                      _id: id,
                      projectId: 'p1',
                      number: 7,
                      title: 'Sick Drawer Task',
                      status: 'in_progress',
                      priority: 'high',
                      labels: [],
                      blockedBy: [],
                      version: 1,
                      healthScore: {
                          score: 45,
                          reasons: ['Past due date', 'Unassigned active task'],
                      },
                  }
                : null,
            isLoading: false,
        }),
        useTasksQuery: () => ({
            data: {
                tasks: [
                    {
                        _id: 't1',
                        number: 1,
                        title: 'Good',
                        status: 'todo',
                        priority: 'low',
                        labels: [],
                        blockedBy: [],
                        healthScore: { score: 100, reasons: [] },
                    },
                    {
                        _id: 't2',
                        number: 2,
                        title: 'Warn',
                        status: 'in_progress',
                        priority: 'high',
                        labels: [],
                        blockedBy: [],
                        healthScore: { score: 75, reasons: ['Unassigned active task'] },
                    },
                ],
            },
            isLoading: false,
        }),
        useWorkloadQuery: () => ({ data: { members: [] }, isLoading: false }),
        useUpdateTaskMutation: () => ({ mutateAsync: vi.fn() }),
        useMoveTaskMutation: () => ({ mutateAsync: vi.fn() }),
        useDeleteTaskMutation: () => ({ mutateAsync: vi.fn() }),
        useAddBlockerMutation: () => ({ mutateAsync: vi.fn() }),
        useRemoveBlockerMutation: () => ({ mutateAsync: vi.fn() }),
        useAddTaskGateMutation: () => ({ mutateAsync: vi.fn() }),
        useRemoveTaskGateMutation: () => ({ mutateAsync: vi.fn() }),
        useTaskCommentsQuery: () => ({ data: { comments: [] }, isLoading: false }),
        useCreateTaskCommentMutation: () => ({ mutateAsync: vi.fn() }),
        useUpdateTaskCommentMutation: () => ({ mutateAsync: vi.fn() }),
        useDeleteTaskCommentMutation: () => ({ mutateAsync: vi.fn() }),
    };
});

describe('Task Health Score UI indicators', () => {
    it('renders warning icon on TaskCard when healthScore < 70', () => {
        const html = renderToString(
            <MemoryRouter>
                <TaskCard
                    projectKey="ENG"
                    task={{
                        _id: 't1',
                        number: 3,
                        title: 'Unhealthy card',
                        priority: 'medium',
                        status: 'in_progress',
                        labels: [],
                        healthScore: { score: 55, reasons: ['Past due date'] },
                    }}
                />
            </MemoryRouter>
        );
        expect(html).toContain('aria-label="Low health score 55"');
    });

    it('renders health dot column in TaskListView', () => {
        const qc = new QueryClient();
        const html = renderToString(
            <QueryClientProvider client={qc}>
                <MemoryRouter>
                    <TaskListView
                        projectId="p1"
                        projectKey="ENG"
                        users={[]}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        ).replace(/<!-- -->/g, '');
        expect(html).toContain('>Health<');
        expect(html).toContain('aria-label="Health 100"');
        expect(html).toContain('bg-health-good');
        expect(html).toContain('aria-label="Health 75"');
        expect(html).toContain('bg-health-warn');
    });

    it('renders health score badge and reasons in TaskDetailDrawer', () => {
        const qc = new QueryClient();
        const html = renderToString(
            <QueryClientProvider client={qc}>
                <MemoryRouter>
                    <TaskDetailDrawer
                        taskId="t7"
                        projectId="p1"
                        projectKey="ENG"
                        users={[]}
                        isOpen={true}
                        onClose={vi.fn()}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        ).replace(/<!-- -->/g, '');
        expect(html).toContain('45/100');
        expect(html).toContain('Past due date');
        expect(html).toContain('Unassigned active task');
    });
});
