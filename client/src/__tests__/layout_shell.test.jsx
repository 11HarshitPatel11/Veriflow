import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '../context/ThemeContext';
import { MobileNav } from '../components/layout/MobileNav';
import { Navbar } from '../components/layout/Navbar';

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
    it('renders MobileNav with horizontally scrolling pill nav and 44px touch targets', () => {
        const html = ReactDOMServer.renderToString(
            <MemoryRouter initialEntries={['/']}>
                <ThemeProvider>
                    <MobileNav />
                </ThemeProvider>
            </MemoryRouter>
        );

        expect(html).toContain('aria-label="Mobile navigation"');
        expect(html).toContain('overflow-x-auto');
        expect(html).toContain('h-[44px]');
        expect(html).toContain('Overview');
        expect(html).toContain('Inbox');
        expect(html).toContain('Workflows');
    });

    it('renders topbar chrome without hamburger button and with Ctrl K trigger and theme toggle', () => {
        const qc = new QueryClient();
        const html = ReactDOMServer.renderToString(
            <QueryClientProvider client={qc}>
                <MemoryRouter initialEntries={['/']}>
                    <ThemeProvider>
                        <Navbar />
                    </ThemeProvider>
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(html).not.toContain('Open sidebar');
        expect(html).toContain('Search or jump to');
        expect(html).toContain('Ctrl K');
        expect(html).toContain('role="switch"');
    });
});
