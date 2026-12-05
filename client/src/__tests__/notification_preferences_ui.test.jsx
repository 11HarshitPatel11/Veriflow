import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { NotificationPreferencesPanel } from '../components/settings/NotificationPreferencesPanel';
import { getTimezonesList } from '../utils/timezones';

vi.mock('../services/api', () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: { data: { preference: {} } } }),
        patch: vi.fn().mockResolvedValue({ data: { data: { preference: {} } } }),
    },
}));

describe('Smart Notifications STEP 4: Notification Preferences UI', () => {
    it('returns a non-empty list of IANA timezones', () => {
        const zones = getTimezonesList();
        expect(Array.isArray(zones)).toBe(true);
        expect(zones.length).toBeGreaterThanOrEqual(30);
        expect(zones).toContain('UTC');
    });

    it('renders quiet hours, timezone, email toggle, batch slider, and per-type overrides table', () => {
        const html = renderToString(
            <NotificationPreferencesPanel
                initialPreference={{
                    quietHoursStart: 22,
                    quietHoursEnd: 8,
                    timezone: 'Asia/Kolkata',
                    emailEnabled: true,
                    batchWindowMinutes: 60,
                    preferences: {
                        ACTION_REQUIRED: { priority: 'urgent', channel: 'both' },
                    },
                }}
            />
        ).replace(/<!-- -->/g, '');
        expect(html).toContain('Smart Notifications');
        expect(html).toContain('Quiet hours start');
        expect(html).toContain('Quiet hours end');
        expect(html).toContain('Timezone');
        expect(html).toContain('Batch window');
        expect(html).toContain('60 min');
        expect(html).toContain('Per-type overrides');
        expect(html).toContain('Save preferences');
    });
});
