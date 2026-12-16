import { describe, it, expect } from 'vitest';
import {
    validateCalendarEventForm,
    applyStartChangeDefaults,
    buildEventPayload,
    updateFieldAndClearError,
} from '../utils/calendarEventForm';

describe('Calendar Schedule Event Form Validation & Defaults', () => {
    it('returns no errors and builds payload with startTime and endTime when all required fields are filled', () => {
        const form = {
            title: 'Sprint Planning',
            type: 'Meeting',
            description: 'Weekly sync',
            startDate: '2026-12-17',
            startClock: '02:30',
            endDate: '2026-12-17',
            endClock: '03:30',
            meetingLink: '',
            location: '',
            visibility: 'org',
        };

        const errors = validateCalendarEventForm(form);
        expect(errors).toEqual({});

        const payload = buildEventPayload(form);
        expect(payload.title).toBe('Sprint Planning');
        expect(payload.startTime).toBe('2026-12-17T02:30');
        expect(payload.endTime).toBe('2026-12-17T03:30');
    });

    it('clears the field error when the user fixes a field after an error', () => {
        const initialErrors = { title: 'Event title is required.', end: 'End time must be after start time.' };
        const form = {
            title: '',
            startDate: '2026-12-17',
            startClock: '02:30',
            endDate: '2026-12-17',
            endClock: '03:30',
        };

        const afterTitleFix = updateFieldAndClearError(form, initialErrors, 'title', 'Fixed Title');
        expect(afterTitleFix.form.title).toBe('Fixed Title');
        expect(afterTitleFix.errors.title).toBeUndefined();
        expect(afterTitleFix.errors.end).toBe('End time must be after start time.');
    });

    it('shows error ONLY on title when title is empty and start/end are valid', () => {
        const errors = validateCalendarEventForm({
            title: '   ',
            startDate: '2026-12-17',
            startClock: '02:30',
            endDate: '2026-12-17',
            endClock: '03:30',
        });

        expect(errors.title).toBeTruthy();
        expect(errors.start).toBeUndefined();
        expect(errors.end).toBeUndefined();
    });

    it('shows error ONLY on end field when end is before or equal to start', () => {
        const errors = validateCalendarEventForm({
            title: 'Design Review',
            startDate: '2026-12-17',
            startClock: '14:30',
            endDate: '2026-12-17',
            endClock: '13:30',
        });

        expect(errors.title).toBeUndefined();
        expect(errors.start).toBeUndefined();
        expect(errors.end).toMatch(/after start/i);
    });

    it('defaults end date to start date and end time to start + 1h when end is empty', () => {
        const step1 = applyStartChangeDefaults(
            { startDate: '', startClock: '', endDate: '', endClock: '' },
            'startDate',
            '2026-12-17'
        );
        expect(step1.startDate).toBe('2026-12-17');
        expect(step1.endDate).toBe('2026-12-17');

        const step2 = applyStartChangeDefaults(step1, 'startClock', '02:30');
        expect(step2.startClock).toBe('02:30');
        expect(step2.endClock).toBe('03:30');
        expect(step2.endDate).toBe('2026-12-17');

        // Rollover past midnight (23:30 -> 00:30 next day when endDate was same as startDate or empty)
        const midnight = applyStartChangeDefaults(
            { startDate: '2026-12-17', startClock: '', endDate: '', endClock: '' },
            'startClock',
            '23:30'
        );
        expect(midnight.endClock).toBe('00:30');
        expect(midnight.endDate).toBe('2026-12-18');
    });
});
