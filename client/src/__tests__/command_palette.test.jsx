import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '../context/ThemeContext';
import {
    registerCommand,
    getDynamicCommands,
    matchCommands,
    computePaletteNextIndex,
    NAVIGATION_CHORDS,
    isTypingTarget,
} from '../components/command-palette/commandRegistry';
import { CommandPalette } from '../components/command-palette/CommandPalette';

vi.mock('../store/authStore', () => ({
    default: () => ({
        user: {
            name: 'Alice Test',
            email: 'alice@veriflow.test',
            organizations: [
                { orgId: { _id: '1', name: 'PixelCraft' }, role: 'ADMIN' },
                { orgId: { _id: '2', name: 'Apex Labs' }, role: 'MANAGER' },
            ],
        },
        setOrg: vi.fn(),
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

describe('Command Palette Registry, Matcher & Keyboard Navigation', () => {
    beforeEach(() => {
        // Ensure clean registry between tests if needed
        const existing = getDynamicCommands();
        expect(Array.isArray(existing)).toBe(true);
    });

    it('supports TaskFlow / feature module registration and cleanup via disposer', () => {
        const unregister = registerCommand({
            id: 'taskflow-new-task',
            label: 'New TaskFlow item',
            group: 'Actions',
            keywords: 'taskflow create',
            shortcut: 'N T',
            action: vi.fn(),
        });

        expect(getDynamicCommands().some((c) => c.id === 'taskflow-new-task')).toBe(true);
        unregister();
        expect(getDynamicCommands().some((c) => c.id === 'taskflow-new-task')).toBe(false);
    });

    it('matches and groups commands cleanly into Actions and Jump to', () => {
        const sample = [
            { id: '1', group: 'Actions', label: 'Create workflow', keywords: 'new approval', action: () => {} },
            { id: '2', group: 'Actions', label: 'Toggle theme', keywords: 'dark light', action: () => {} },
            { id: '3', group: 'Jump to', label: 'Workflows & Approvals', keywords: 'tasks', action: () => {} },
            { id: '4', group: 'Jump to', label: 'Calendar', keywords: 'events', action: () => {} },
        ];

        const all = matchCommands(sample, '');
        expect(all.grouped.map((g) => g.group)).toEqual(['Actions', 'Jump to']);
        expect(all.flat).toHaveLength(4);

        const filtered = matchCommands(sample, 'workflow');
        expect(filtered.flat.map((c) => c.id)).toEqual(['1', '3']);

        const multiToken = matchCommands(sample, 'dark mode light');
        expect(multiToken.flat).toHaveLength(0);

        const twoWords = matchCommands(sample, 'dark light');
        expect(twoWords.flat.map((c) => c.id)).toEqual(['2']);
    });

    it('computes wrapped Up/Down/Home/End palette selection indices accurately', () => {
        expect(computePaletteNextIndex('ArrowDown', 0, 4)).toBe(1);
        expect(computePaletteNextIndex('ArrowDown', 3, 4)).toBe(0);
        expect(computePaletteNextIndex('ArrowUp', 0, 4)).toBe(3);
        expect(computePaletteNextIndex('ArrowUp', 2, 4)).toBe(1);
        expect(computePaletteNextIndex('Home', 2, 4)).toBe(0);
        expect(computePaletteNextIndex('End', 0, 4)).toBe(3);
        expect(computePaletteNextIndex('ArrowDown', 0, 0)).toBe(-1);
    });

    it('maps global navigation chords g then d/a/c/k and guards typing targets', () => {
        expect(NAVIGATION_CHORDS.d.path).toBe('/');
        expect(NAVIGATION_CHORDS.a.path).toBe('/workflows');
        expect(NAVIGATION_CHORDS.c.path).toBe('/communication');
        expect(NAVIGATION_CHORDS.k.path).toBe('/calendar');

        expect(isTypingTarget({ tagName: 'INPUT' })).toBe(true);
        expect(isTypingTarget({ tagName: 'TEXTAREA' })).toBe(true);
        expect(isTypingTarget({ tagName: 'SELECT' })).toBe(true);
        expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
        expect(isTypingTarget({ tagName: 'BODY', isContentEditable: false })).toBe(false);
        expect(isTypingTarget(null)).toBe(false);
    });

    it('renders CommandPalette with ARIA listbox, activedescendant, blue inset bar, and workspace switching', () => {
        const qc = new QueryClient();
        const html = ReactDOMServer.renderToString(
            <QueryClientProvider client={qc}>
                <MemoryRouter initialEntries={['/']}>
                    <ThemeProvider>
                        <CommandPalette isOpen={true} onClose={vi.fn()} />
                    </ThemeProvider>
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(html).toContain('role="dialog"');
        expect(html).toContain('aria-modal="true"');
        expect(html).toContain('aria-activedescendant=');
        expect(html).toContain('role="listbox"');
        expect(html).toContain('role="option"');
        expect(html).toContain('aria-selected="true"');
        expect(html).toContain('shadow-[inset_3px_0_0_0_var(--color-brand)]');
        expect(html).toContain('Switch workspace to Apex Labs');
        expect(html).toContain('G then D/A/C/K');
    });
});
