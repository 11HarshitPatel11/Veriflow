import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import Members, { InviteLinkPanel } from '../pages/Members';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn(),
        patch: vi.fn(),
    },
}));

vi.mock('../hooks/useActiveOrg', () => ({
    default: () => ({ orgId: 'org-1', isAdmin: true }),
}));

vi.mock('../store/authStore', () => ({
    default: (selector) => selector({ user: { _id: 'u-admin' } }),
}));

describe('Members one-time invite link panel', () => {
    it('renders placeholder before invite and never displays links for existing invites', () => {
        const emptyHtml = renderToString(<InviteLinkPanel inviteUrl="" />).replace(/<!-- -->/g, '');
        expect(emptyHtml).toContain('Send an invite first to get a link.');
        expect(emptyHtml).not.toContain('Copy invite link');
        expect(emptyHtml).not.toContain('/join?token=');

        const pageHtml = renderToString(<Members />).replace(/<!-- -->/g, '');
        expect(pageHtml).toContain('Send an invite first to get a link.');
        expect(pageHtml).not.toContain('/join?token=');
    });

    it('renders the one-time inviteUrl with Copy button and single-display note after create/resend', () => {
        const url = 'https://veriflow.app/join?token=rawtoken1';
        const html = renderToString(
            <InviteLinkPanel inviteUrl={url} copied={false} onCopy={() => {}} />
        ).replace(/<!-- -->/g, '');

        expect(html).toContain(url);
        expect(html).toContain('Copy invite link');
        expect(html).toContain('Link is shown once. Resend to get a new link.');
        expect(html).not.toContain('Send an invite first to get a link.');
    });
});
