import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { GateBadge } from '../components/taskflow/GateBadge';
import { checkGateDropAllowed } from '../utils/taskflowHelpers';

vi.mock('react-hot-toast', () => ({
    toast: {
        error: vi.fn(),
    },
}));

describe('USP STEP 3: GateBadge & Drag-to-Done Gate Guard', () => {
    it('GateBadge renders pending, cleared, and rejected states with truncated title', () => {
        const pendingHtml = renderToString(
            <MemoryRouter>
                <GateBadge
                    gate={{ workflowId: 'wf1', requiredStatus: 'APPROVED', openedAt: new Date().toISOString() }}
                    workflowTitle="Very Long Production Security Signoff Workflow"
                />
            </MemoryRouter>
        ).replace(/<!-- -->/g, '');
        expect(pendingHtml).toContain('Very Long Production Sec…');
        expect(pendingHtml).toContain('/workflows/wf1');

        const clearedHtml = renderToString(
            <MemoryRouter>
                <GateBadge
                    gate={{
                        workflowId: 'wf1',
                        requiredStatus: 'APPROVED',
                        resolvedAt: new Date().toISOString(),
                        resolutionReason: 'APPROVED',
                    }}
                    workflowTitle="Deploy Sign-off"
                />
            </MemoryRouter>
        ).replace(/<!-- -->/g, '');
        expect(clearedHtml).toContain('Gate cleared');

        const rejectedHtml = renderToString(
            <MemoryRouter>
                <GateBadge
                    gate={{
                        workflowId: 'wf1',
                        requiredStatus: 'APPROVED',
                        resolvedAt: new Date().toISOString(),
                        resolutionReason: 'REJECTED',
                    }}
                    workflowTitle="Deploy Sign-off"
                />
            </MemoryRouter>
        ).replace(/<!-- -->/g, '');
        expect(rejectedHtml).toContain('Gate rejected (can proceed)');
        expect(rejectedHtml).toContain('bg-pill-coral-bg');
    });

    it('checkGateDropAllowed blocks dragging gated unresolved card to done and shows toast', () => {
        const blocked = checkGateDropAllowed(
            {
                _id: 't1',
                gate: { workflowId: 'wf1', requiredStatus: 'APPROVED', openedAt: '2026-12-01' },
                isGated: true,
            },
            'done',
            'Security Sign-off'
        );
        expect(blocked).toBe(false);
        expect(toast.error).toHaveBeenCalled();

        const allowed = checkGateDropAllowed(
            {
                _id: 't1',
                gate: { workflowId: 'wf1', resolvedAt: '2026-12-02', resolutionReason: 'APPROVED' },
                isGated: false,
            },
            'done',
            'Security Sign-off'
        );
        expect(allowed).toBe(true);
    });
});
