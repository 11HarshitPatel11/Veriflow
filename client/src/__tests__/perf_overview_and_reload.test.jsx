import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '../context/ThemeContext';
import { Dashboard } from '../pages/Dashboard';
import { ProtectedRoute } from '../components/common/ProtectedRoute';

const capturedUseQueries = [];

vi.mock('@tanstack/react-query', async () => {
    const actual = await vi.importActual('@tanstack/react-query');
    return {
        ...actual,
        useQuery: (options) => {
            capturedUseQueries.push(options);
            return actual.useQuery(options);
        },
    };
});

const mockAuthState = {
    token: 'valid-token',
    user: { _id: 'user-1', name: 'Admin User', email: 'admin@acme.com' },
    orgId: 'org-1',
    isLoading: false,
};

vi.mock('../store/authStore', () => ({
    default: () => mockAuthState,
}));

vi.mock('../hooks/useActiveOrg', () => ({
    default: () => ({
        orgId: 'org-1',
        orgName: 'Acme Corp',
        role: 'ADMIN',
        hasRole: (...roles) => roles.includes('ADMIN'),
    }),
}));

const apiGetMock = vi.fn();

vi.mock('../services/api', () => ({
    default: {
        get: (...args) => apiGetMock(...args),
        post: vi.fn(),
    },
}));

describe('Overview Request Deduplication & ProtectedRoute Reload', () => {
    beforeEach(() => {
        capturedUseQueries.length = 0;
        apiGetMock.mockReset();
        apiGetMock.mockImplementation((url) => {
            if (url === '/workflows') return Promise.resolve({ data: [] });
            if (url.startsWith('/projects')) return Promise.resolve({ data: { data: { projects: [{ _id: 'p1', key: 'AC', name: 'Acme', taskCounter: 5 }] } } });
            if (url.startsWith('/tasks')) return Promise.resolve({ data: { data: { tasks: [] } } });
            if (url === '/workload') return Promise.resolve({ data: { data: { members: [] } } });
            if (url === '/auth/users') return Promise.resolve({ data: { users: [] } });
            if (url.includes('/blocker-graph')) return Promise.resolve({ data: { data: { nodes: [], edges: [], cycles: [] } } });
            return Promise.resolve({ data: {} });
        });
        mockAuthState.token = 'valid-token';
        mockAuthState.user = { _id: 'user-1', name: 'Admin User', email: 'admin@acme.com' };
        mockAuthState.isLoading = false;
    });

    it('Overview mounts with deduplicated queries, staleTime configured, and secondary panels deferred', async () => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        ReactDOMServer.renderToString(
            <QueryClientProvider client={qc}>
                <ThemeProvider>
                    <MemoryRouter initialEntries={['/']}>
                        <Dashboard />
                    </MemoryRouter>
                </ThemeProvider>
            </QueryClientProvider>
        );

        const keys = capturedUseQueries.map((q) => JSON.stringify(q.queryKey));
        // Every queryKey on Overview mount is unique (no duplicate queries)
        expect(new Set(keys).size).toBe(keys.length);

        // No redundant isDecision=true or isGated=true task queries
        expect(keys.some((k) => k.includes('isDecision'))).toBe(false);
        expect(keys.some((k) => k.includes('isGated'))).toBe(false);

        // Execute all initially enabled queryFns and assert each endpoint is called once
        for (const q of capturedUseQueries) {
            if (q.enabled !== false && typeof q.queryFn === 'function') {
                await q.queryFn();
            }
        }
        const calledUrls = apiGetMock.mock.calls.map((c) => c[0]);
        expect(calledUrls.length).toBeGreaterThanOrEqual(2);
        const counts = calledUrls.reduce((acc, u) => {
            acc[u] = (acc[u] || 0) + 1;
            return acc;
        }, {});
        for (const [url, count] of Object.entries(counts)) {
            expect(count, `Expected ${url} to be called once, got ${count}`).toBe(1);
        }

        // Secondary panels (workload, org-users) are deferred on initial paint (enabled: false)
        const workloadQuery = capturedUseQueries.find((q) => JSON.stringify(q.queryKey).includes('workload'));
        const usersQuery = capturedUseQueries.find((q) => JSON.stringify(q.queryKey).includes('org-users'));
        expect(workloadQuery?.enabled).toBe(false);
        expect(workloadQuery?.staleTime).toBe(5 * 60_000);
        expect(usersQuery?.enabled).toBe(false);
        expect(usersQuery?.staleTime).toBe(5 * 60_000);
    });

    it('ProtectedRoute waits for isLoading and stays on /workflows when session is valid on reload', () => {
        const renderAtWorkflows = () =>
            ReactDOMServer.renderToString(
                <MemoryRouter initialEntries={['/workflows']}>
                    <Routes>
                        <Route path="/login" element={<div>Login Page</div>} />
                        <Route
                            path="/workflows"
                            element={
                                <ProtectedRoute>
                                    <div>Workflows Page</div>
                                </ProtectedRoute>
                            }
                        />
                    </Routes>
                </MemoryRouter>
            );

        // 1. While bootstrapping, shows loading spinner instead of redirecting to /login
        mockAuthState.token = null;
        mockAuthState.user = null;
        mockAuthState.isLoading = true;
        const loadingHtml = renderAtWorkflows();
        expect(loadingHtml).toContain('aria-label="Loading workspace"');
        expect(loadingHtml).not.toContain('Login Page');

        // 2. Session restored after bootstrap completes -> renders /workflows directly
        mockAuthState.token = 'restored-jwt';
        mockAuthState.user = { _id: 'user-1', name: 'Admin User' };
        mockAuthState.isLoading = false;
        const authedHtml = renderAtWorkflows();
        expect(authedHtml).toContain('Workflows Page');
        expect(authedHtml).not.toContain('Login Page');
    });
});
