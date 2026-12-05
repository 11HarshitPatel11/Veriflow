import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getDeterministicAvatarVariant, getInitials } from '../components/ui/avatarUtils';
import { Avatar } from '../components/ui/Avatar';
import { computeOverviewMetrics, computeTaskHealthSummary } from '../utils/overviewMetrics';
import { Dashboard } from '../pages/Dashboard';
import { ThemeProvider } from '../context/ThemeContext';

vi.mock('../store/authStore', () => ({
    default: () => ({
        user: { _id: 'user-riya-1', name: 'Riya Sharma', email: 'riya@veriflow.test' },
        orgId: 'org-1',
    }),
}));

vi.mock('../hooks/useActiveOrg', () => ({
    default: () => ({
        orgId: 'org-1',
        orgName: 'PixelCraft',
        role: 'MANAGER',
        hasRole: (...roles) => roles.includes('MANAGER'),
    }),
}));

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: [] }),
        post: vi.fn(),
    },
}));

describe('Overview Page Real Data Metrics & Deterministic Avatars', () => {
    it('deterministically selects one of the 4 illustrated avatars from userId', () => {
        const v1 = getDeterministicAvatarVariant('6b0c141192b52a40089e9ecb');
        const v2 = getDeterministicAvatarVariant('6b0c141192b52a40089e9ecb');
        expect(v1).toBe(v2);
        expect(v1).toBeGreaterThanOrEqual(1);
        expect(v1).toBeLessThanOrEqual(4);

        const html = ReactDOMServer.renderToString(
            <Avatar userId="6b0c141192b52a40089e9ecb" name="Aman Verma" />
        );
        expect(html).toContain('role="img"');
        expect(html).toContain('aria-label="Aman Verma"');
        expect(html).toContain(`data-initials="${getInitials('Aman Verma')}"`);
    });

    it('counts only pending approvals matching user role + assigned open incidents', () => {
        const workflows = [
            {
                _id: 'wf1',
                type: 'APPROVAL',
                status: 'SUBMITTED',
                title: 'Server purchase',
                createdAt: new Date().toISOString(),
                approvalSteps: [{ level: 1, role: 'MANAGER', status: 'PENDING' }],
            },
            {
                _id: 'wf2',
                type: 'APPROVAL',
                status: 'SUBMITTED',
                title: 'HR policy',
                createdAt: new Date().toISOString(),
                approvalSteps: [{ level: 1, role: 'HR', status: 'PENDING' }],
            },
            {
                _id: 'wf3',
                type: 'INCIDENT',
                status: 'OPEN',
                title: 'Checkout 500',
                assignedTo: { _id: 'user-riya-1', name: 'Riya' },
                createdAt: new Date().toISOString(),
            },
            {
                _id: 'wf4',
                type: 'INCIDENT',
                status: 'OPEN',
                title: 'Other incident',
                assignedTo: { _id: 'user-other', name: 'Aman' },
                createdAt: new Date().toISOString(),
            },
        ];

        const metrics = computeOverviewMetrics(workflows, { _id: 'user-riya-1' }, 'MANAGER', 'all');
        expect(metrics.pendingApprovals).toHaveLength(1);
        expect(metrics.assignedIncidents).toHaveLength(1);
        expect(metrics.needsYou).toHaveLength(2);
    });

    it('shows All clear empty state and never fake radar/workload or "0 items need you"', () => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        qc.setQueryData(['workflows', 'org-1'], []);
        qc.setQueryData(['projects'], []);
        qc.setQueryData(['workload'], { members: [] });

        const html = ReactDOMServer.renderToString(
            <QueryClientProvider client={qc}>
                <MemoryRouter>
                    <ThemeProvider>
                        <Dashboard />
                    </ThemeProvider>
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(html).toContain('All clear');
        expect(html).toContain('No projects yet');
        expect(html).toContain('No workload data');
        expect(html).toContain('No pinned decisions');
        expect(html).not.toContain('0 items need you');
        expect(html).not.toContain('PixelCraft');
        expect(html).not.toContain('Razorpay or Stripe');
        expect(html).toContain('Task Health');
    });

    it('computes healthy, warning, and critical task health counts', () => {
        const summary = computeTaskHealthSummary([
            { status: 'todo', healthScore: { score: 95 } },
            { status: 'in_progress', healthScore: { score: 75 } },
            { status: 'in_review', healthScore: { score: 45 } },
            { status: 'done', healthScore: { score: 30 } },
        ]);
        expect(summary).toEqual({ healthy: 1, warning: 1, critical: 1, total: 3 });
    });
});
