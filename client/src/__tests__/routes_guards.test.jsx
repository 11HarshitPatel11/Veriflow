import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

const authState = {
    token: null,
    user: null,
    isLoading: false,
};

const activeOrgState = {
    orgId: 'org-1',
    orgName: 'PixelCraft',
    role: 'EMPLOYEE',
    hasRole: (...roles) => roles.includes(activeOrgState.role),
};

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        Navigate: ({ to, replace, state }) => (
            <div
                data-testid="navigate-redirect"
                data-to={to}
                data-replace={String(Boolean(replace))}
                data-from={state?.from?.pathname || ''}
            />
        ),
    };
});

vi.mock('../store/authStore', () => ({
    default: () => authState,
}));

vi.mock('../hooks/useActiveOrg', () => ({
    default: () => activeOrgState,
}));

import ProtectedRoute from '../components/common/ProtectedRoute';
import RoleRoute from '../components/common/RoleRoute';

describe('Route Guards (ProtectedRoute & RoleRoute)', () => {
    beforeEach(() => {
        authState.token = null;
        authState.user = null;
        authState.isLoading = false;
        activeOrgState.role = 'EMPLOYEE';
    });

    it('ProtectedRoute renders loading status while auth is hydrating', () => {
        authState.isLoading = true;
        const html = ReactDOMServer.renderToString(
            <MemoryRouter initialEntries={['/']}>
                <ProtectedRoute>
                    <div>Secret Workspace</div>
                </ProtectedRoute>
            </MemoryRouter>
        );
        expect(html).toContain('role="status"');
        expect(html).not.toContain('Secret Workspace');
    });

    it('ProtectedRoute redirects unauthenticated users to /login with origin state', () => {
        const html = ReactDOMServer.renderToString(
            <MemoryRouter initialEntries={['/settings']}>
                <ProtectedRoute>
                    <div>Secret Workspace</div>
                </ProtectedRoute>
            </MemoryRouter>
        );
        expect(html).toContain('data-testid="navigate-redirect"');
        expect(html).toContain('data-to="/login"');
        expect(html).toContain('data-from="/settings"');
        expect(html).not.toContain('Secret Workspace');
    });

    it('ProtectedRoute renders children when authenticated', () => {
        authState.token = 'jwt-token';
        authState.user = { _id: 'u1', name: 'Riya Sharma' };
        const html = ReactDOMServer.renderToString(
            <MemoryRouter initialEntries={['/']}>
                <ProtectedRoute>
                    <div>Secret Workspace</div>
                </ProtectedRoute>
            </MemoryRouter>
        );
        expect(html).toContain('Secret Workspace');
    });

    it('RoleRoute blocks unauthorized roles with 403 EmptyState and allows authorized roles', () => {
        activeOrgState.role = 'EMPLOYEE';
        const blockedHtml = ReactDOMServer.renderToString(
            <MemoryRouter>
                <RoleRoute allowedRoles={['ADMIN', 'HR']}>
                    <div>Audit Matrix</div>
                </RoleRoute>
            </MemoryRouter>
        );
        expect(blockedHtml).toContain('data-empty-variant="403"');
        expect(blockedHtml).toContain('Access restricted');
        expect(blockedHtml).not.toContain('Audit Matrix');

        activeOrgState.role = 'ADMIN';
        const allowedHtml = ReactDOMServer.renderToString(
            <MemoryRouter>
                <RoleRoute allowedRoles={['ADMIN', 'HR']}>
                    <div>Audit Matrix</div>
                </RoleRoute>
            </MemoryRouter>
        );
        expect(allowedHtml).toContain('Audit Matrix');
        expect(allowedHtml).not.toContain('Access restricted');
    });
});
