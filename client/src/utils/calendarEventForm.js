export const INITIAL_EVENT_FORM = {
    title: '',
    type: 'Meeting',
    description: '',
    startDate: '',
    startClock: '',
    endDate: '',
    endClock: '',
    meetingLink: '',
    location: '',
    visibility: 'org',
};

function addDaysToIsoDate(isoDate, days) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
}

/**
 * Updates a form field and defaults endDate to startDate and endClock to start + 1h
 * when the corresponding end field is currently empty.
 */
export function applyStartChangeDefaults(form, field, value) {
    const next = { ...form, [field]: value };

    if (field === 'startDate' && value && !form.endDate) {
        next.endDate = value;
    }

    if (field === 'startClock' && /^\d{2}:\d{2}$/.test(value)) {
        if (!form.endClock) {
            const [hh, mm] = value.split(':').map(Number);
            const totalMinutes = hh * 60 + mm + 60;
            const nextH = Math.floor(totalMinutes / 60) % 24;
            const nextM = totalMinutes % 60;
            next.endClock = `${String(nextH).padStart(2, '0')}:${String(nextM).padStart(2, '0')}`;

            if (totalMinutes >= 24 * 60 && next.startDate && (!form.endDate || form.endDate === next.startDate)) {
                next.endDate = addDaysToIsoDate(next.startDate, 1);
            } else if (!next.endDate && next.startDate) {
                next.endDate = next.startDate;
            }
        } else if (!next.endDate && next.startDate) {
            next.endDate = next.startDate;
        }
    }

    return next;
}

/**
 * Validates the Schedule Event form and returns field-level errors ({ title, start, end }).
 */
export function validateCalendarEventForm(form) {
    const errors = {};

    if (!form.title || !form.title.trim()) {
        errors.title = 'Event title is required.';
    }

    if (!form.startDate || !form.startClock) {
        errors.start = 'Start date and time are required.';
    }

    if (!form.endDate || !form.endClock) {
        errors.end = 'End date and time are required.';
    }

    if (!errors.start && !errors.end) {
        const startMs = new Date(`${form.startDate}T${form.startClock}`).getTime();
        const endMs = new Date(`${form.endDate}T${form.endClock}`).getTime();
        if (Number.isNaN(startMs)) {
            errors.start = 'Enter a valid start date and time.';
        } else if (Number.isNaN(endMs)) {
            errors.end = 'Enter a valid end date and time.';
        } else if (endMs <= startMs) {
            errors.end = 'End time must be after start time.';
        }
    }

    return errors;
}

/**
 * Maps form state into the API payload expected by POST /api/calendar.
 */
export function buildEventPayload(form) {
    return {
        title: form.title.trim(),
        type: form.type,
        description: form.description,
        startTime: `${form.startDate}T${form.startClock}`,
        endTime: `${form.endDate}T${form.endClock}`,
        meetingLink: form.meetingLink,
        location: form.location,
        visibility: form.visibility,
    };
}

/**
 * Updates a form field, applies start->end defaults when applicable, and clears
 * any validation error on that field (plus any stale submit error).
 */
export function updateFieldAndClearError(form, errors, field, value) {
    const nextForm =
        field === 'startDate' || field === 'startClock'
            ? applyStartChangeDefaults(form, field, value)
            : { ...form, [field]: value };

    const nextErrors = { ...errors };
    if (field === 'title') delete nextErrors.title;
    if (field === 'startDate' || field === 'startClock') delete nextErrors.start;
    if (field === 'endDate' || field === 'endClock') delete nextErrors.end;
    delete nextErrors.submit;

    return { form: nextForm, errors: nextErrors };
}
