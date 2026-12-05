import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Decisions } from '../pages/Decisions';
import { groupDecisionsByMonth, getDecisionTargetPath } from '../utils/decisionsHelpers';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: { data: { decisions: [], nextCursor: null } } }),
    },
}));

vi.mock('../services/tasks.api', () => ({
    useProjectsQuery: () => ({ data: [] }),
}));

describe('Smart Notifications STEP 6: Unified Decision Log UI', () => {
    it('groups decisions by month and builds task/workflow target links', () => {
        const groups = groupDecisionsByMonth([
            { id: '1', type: 'task', entityId: 't1', entityKey: 'ENG-1', projectId: 'p1', pinnedAt: '2026-12-03T10:00:00.000Z' },
            { id: '2', type: 'workflow', entityId: 'w1', entityKey: 'APPROVAL', pinnedAt: '2026-11-15T10:00:00.000Z' },
        ]);
        expect(groups).toHaveLength(2);
        expect(groups[0].label).toBe('December 2026');
        expect(groups[1].label).toBe('November 2026');

        expect(getDecisionTargetPath({ type: 'task', entityId: 't1', entityKey: 'ENG-1', projectId: 'p1' }))
            .toBe('/projects/p1?task=ENG-1');
        expect(getDecisionTargetPath({ type: 'workflow', entityId: 'w1' }))
            .toBe('/workflows/w1');
    });

    it('renders Decision Log heading, search input, and empty state', () => {
        const qc = new QueryClient();
        qc.setQueryData(['decisions', { q: '', projectId: '', authorId: '', fromDate: '', toDate: '' }], {
            decisions: [],
            nextCursor: null,
        });
        const html = renderToString(
            <QueryClientProvider client={qc}>
                <MemoryRouter>
                    <Decisions />
                </MemoryRouter>
            </QueryClientProvider>
        );
        expect(html).toContain('Decision Log');
        expect(html).toContain('Search pinned decisions');
        expect(html).toContain('No decisions recorded yet');
    });
});
