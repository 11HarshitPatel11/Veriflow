import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';

vi.mock('../store/authStore', () => ({
    default: (selector) => selector({ user: { _id: 'u-admin' } }),
}));

import { ActiveMembersTable } from '../pages/Members';

describe('Members ActiveMembersTable & Remove action', () => {
    const members = [
        { _id: 'u-admin', name: 'Alice Admin', email: 'alice@acme.com', role: 'ADMIN' },
        { _id: 'u-emp', name: 'Bob Employee', email: 'bob@acme.com', role: 'EMPLOYEE' },
    ];

    it('renders Remove button for other members when viewer is ADMIN, and hides it for self', () => {
        const html = renderToString(
            <ActiveMembersTable
                members={members}
                isAdmin={true}
                currentUserId="u-admin"
                onRemoveClick={() => {}}
            />
        ).replace(/<!-- -->/g, '');

        expect(html).toContain('Alice Admin');
        expect(html).toContain('(You)');
        expect(html).toContain('Bob Employee');
        expect(html).toContain('Remove Bob Employee');
        expect(html).not.toContain('Remove Alice Admin');
    });

    it('hides Remove action column when viewer is not ADMIN', () => {
        const html = renderToString(
            <ActiveMembersTable
                members={members}
                isAdmin={false}
                currentUserId="u-emp"
                onRemoveClick={() => {}}
            />
        ).replace(/<!-- -->/g, '');

        expect(html).toContain('Alice Admin');
        expect(html).toContain('Bob Employee');
        expect(html).not.toContain('Remove Bob Employee');
        expect(html).not.toContain('Remove Alice Admin');
    });
});
