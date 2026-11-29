import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { MobileNav } from '../components/layout/MobileNav';

// Mock stores and query client
vi.mock('../store/authStore', () => ({
    default: () => ({
        user: { name: 'Alice Test', email: 'alice@veriflow.test', organizations: [{ orgId: '1', role: 'ADMIN' }] },
        token: 'mock-token',
        logout: vi.fn(),
    }),
}));

vi.mock('../hooks/useActiveOrg', () => ({
    default: () => ({
        orgId: '1',
        orgName: 'PixelCraft',
        role: 'ADMIN',
        hasRole: () => true,
    }),
}));

vi.mock('../store/communicationStore', () => ({
    default: () => ({
        unreadCounts: { channel1: 4 },
        fetchChannels: vi.fn(),
        fetchConversations: vi.fn(),
        addMessage: vi.fn(),
    }),
}));

vi.mock('../lib/socket', () => ({
    initSocket: () => ({
        on: vi.fn(),
        off: vi.fn(),
    }),
}));

describe('Veriflow App Shell & Responsive Nav', () => {
    it('renders MobileNav with horizontally scrolling pill nav and min 44px touch targets', () => {
        const html = ReactDOMServer.renderToString(
            <MemoryRouter initialEntries={['/']}>
                <ThemeProvider>
                    <MobileNav />
                </ThemeProvider>
            </MemoryRouter>
        );

        // Assert MobileNav container semantics
        expect(html).toContain('aria-label="Mobile navigation"');
        expect(html).toContain('overflow-x-auto');

        // Assert 44px touch target specification
        expect(html).toContain('min-h-[44px]');

        // Assert primary navigation items exist
        expect(html).toContain('Overview');
        expect(html).toContain('Inbox');
        expect(html).toContain('My tasks');
        expect(html).toContain('Projects');
        expect(html).toContain('Approvals');
    });
});
