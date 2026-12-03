import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { generateProjectKey } from '../utils/projectKey';
import Projects from '../pages/Projects';

vi.mock('../hooks/useActiveOrg', () => ({
    default: () => ({ orgId: 'org1', role: 'ADMIN', hasRole: (...r) => r.includes('ADMIN') }),
}));

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: { users: [] } }),
    },
}));

describe('TaskFlow STEP 2: Project Pages & Key Generator', () => {
    it('generateProjectKey derives 2-5 uppercase letters from project name', () => {
        expect(generateProjectKey('Website Revamp')).toBe('WR');
        expect(generateProjectKey('TaskFlow')).toBe('TASK');
        expect(generateProjectKey('Ops And Finance Core Team Alpha')).toBe('OAFCT');
    });

    it('Projects page renders empty state when no projects exist', () => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        qc.setQueryData(['projects'], []);

        const html = renderToString(
            <QueryClientProvider client={qc}>
                <MemoryRouter>
                    <Projects />
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(html).toContain('No projects yet');
    });

    it('Projects page renders project cards with key badge and task count', () => {
        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        qc.setQueryData(['projects'], [
            {
                _id: 'p1',
                key: 'TF',
                name: 'TaskFlow Core',
                description: 'Main sprint board',
                taskCounter: 14,
                updatedAt: new Date().toISOString(),
            },
        ]);

        const html = renderToString(
            <QueryClientProvider client={qc}>
                <MemoryRouter>
                    <Projects />
                </MemoryRouter>
            </QueryClientProvider>
        );

        const text = html.replace(/<!-- -->/g, '');
        expect(text).toContain('TaskFlow Core');
        expect(text).toContain('TF');
        expect(text).toContain('14 tasks');
    });
});
