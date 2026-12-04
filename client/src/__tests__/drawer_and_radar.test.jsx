import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BlockerRadarPanel } from '../components/taskflow/BlockerRadarPanel';
import { TaskDetailDrawer } from '../components/taskflow/TaskDetailDrawer';

vi.mock('../hooks/useActiveOrg', () => ({
    default: () => ({ orgId: 'org1', role: 'ADMIN', hasRole: (...r) => r.includes('ADMIN') }),
}));

vi.mock('../store/authStore', () => ({
    default: () => ({ user: { _id: 'u1', name: 'Riya' }, orgId: 'org1' }),
}));

describe('TaskFlow STEP 5 & 6: TaskDetailDrawer & BlockerRadarPanel', () => {
    it('TaskDetailDrawer renders editable title, status, blockers warning, and estimate', () => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        qc.setQueryData(['task', 't1'], {
            _id: 't1',
            projectId: 'p1',
            number: 142,
            title: 'Login UI',
            description: 'Build login screen',
            status: 'todo',
            priority: 'high',
            labels: ['ui'],
            estimateHours: 6,
            blockedBy: ['b1'],
            isBlocked: true,
            blockedForHours: 12,
            version: 2,
            createdAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-02T00:00:00.000Z',
        });
        qc.setQueryData(['tasks', 'p1', {}], {
            tasks: [
                { _id: 'b1', number: 139, title: 'Design handoff', status: 'in_progress' },
            ],
            nextCursor: null,
        });

        const html = renderToString(
            <QueryClientProvider client={qc}>
                <MemoryRouter>
                    <TaskDetailDrawer
                        taskId="t1"
                        projectId="p1"
                        projectKey="TF"
                        orgUsers={[]}
                        onClose={() => {}}
                        onSelectTask={() => {}}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        );

        const text = html.replace(/<!-- -->/g, '');
        expect(text).toContain('TF-142');
        expect(text).toContain('Login UI');
        expect(text).toContain('Blocked by open dependencies');
        expect(text).toContain('TF-139');
    });

    it('BlockerRadarPanel renders EmptyState when no blockers exist and impact summary when blocked', () => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        qc.setQueryData(['blocker-graph', 'p1'], {
            nodes: [],
            edges: [],
            rootCauses: [],
            chains: [],
        });

        const emptyHtml = renderToString(
            <QueryClientProvider client={qc}>
                <MemoryRouter>
                    <BlockerRadarPanel
                        projectId="p1"
                        projectKey="TF"
                        projectName="Website revamp"
                        tasks={[]}
                        orgUsers={[]}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        );
        expect(emptyHtml).toContain('All clear');

        const qc2 = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        qc2.setQueryData(['blocker-graph', 'p1'], {
            nodes: [
                { id: 'b1', number: 139, title: 'Design handoff', status: 'in_progress', priority: 'high', estimateHours: 8, isBlocked: false, isRootCause: true },
                { id: 't1', number: 142, title: 'Login UI', status: 'todo', priority: 'high', estimateHours: 16, isBlocked: true, isRootCause: false },
            ],
            edges: [{ from: 'b1', to: 't1' }],
            rootCauses: [{ id: 'b1', number: 139, title: 'Design handoff', status: 'in_progress', priority: 'high', estimateHours: 8, isBlocked: false, isRootCause: true }],
            chains: [{ rootCauseId: 'b1', impactedCount: 1, totalEstimatedDelayHours: 24, impactedTaskIds: ['t1'] }],
        });

        const activeHtml = renderToString(
            <QueryClientProvider client={qc2}>
                <MemoryRouter>
                    <BlockerRadarPanel
                        projectId="p1"
                        projectKey="TF"
                        projectName="Website revamp"
                        tasks={[]}
                        orgUsers={[]}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        );
        const text = activeHtml.replace(/<!-- -->/g, '');
        expect(text).toContain('TF-139');
        expect(text).toContain('Unblock TF-139 to free the chain');
    });
});
