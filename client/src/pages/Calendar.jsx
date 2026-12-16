import React, { useState, useEffect, useCallback } from 'react';
import {
    ChevronLeft,
    ChevronRight,
    Plus,
    Users,
    Video,
    Clock,
    Check,
    X,
    Trash2,
} from 'lucide-react';
import {
    format,
    addMonths,
    subMonths,
    addWeeks,
    subWeeks,
    addDays,
    subDays,
    startOfWeek,
    endOfWeek,
    eachDayOfInterval,
    startOfMonth,
    endOfMonth,
    isSameMonth,
    isSameDay,
    isToday,
} from 'date-fns';
import { toast } from 'react-hot-toast';
import useCalendarStore from '../store/calendarStore';
import useAuthStore from '../store/authStore';
import useActiveOrg from '../hooks/useActiveOrg';
import {
    INITIAL_EVENT_FORM,
    validateCalendarEventForm,
    buildEventPayload,
    updateFieldAndClearError,
} from '../utils/calendarEventForm';
import {
    Avatar,
    Button,
    EmptyState,
    ErrorState,
    Input,
    Modal,
    Pill,
    SegmentedControl,
    Select,
    Skeleton,
} from '../components/ui';

const VIEW_OPTIONS = [
    { value: 'month', label: 'Month' },
    { value: 'week', label: 'Week' },
    { value: 'day', label: 'Day' },
    { value: 'agenda', label: 'Agenda' },
];

const EVENT_TYPE_OPTIONS = [
    { value: 'Meeting', label: 'Meeting' },
    { value: 'Deadline', label: 'Deadline' },
    { value: 'Interview', label: 'Interview' },
    { value: 'Training Session', label: 'Training Session' },
    { value: 'Leave', label: 'Leave' },
    { value: 'Company Holiday', label: 'Company Holiday' },
];

const VISIBILITY_OPTIONS = [
    { value: 'org', label: 'Organization' },
    { value: 'team', label: 'Team only' },
    { value: 'private', label: 'Private' },
];

function getEventBadgeStyle(type) {
    switch (type) {
        case 'Meeting':
            return 'bg-brand text-white border-brand';
        case 'Deadline':
            return 'bg-coral text-on-coral border-coral';
        case 'Company Holiday':
        case 'Training Session':
            return 'bg-pill-blue-bg text-pill-blue-text border-brand/30';
        default:
            return 'bg-pill-neutral-bg text-ink border-line';
    }
}

export default function CalendarModule() {
    const { user } = useAuthStore();
    const { isAdmin } = useActiveOrg();
    const { events, fetchEvents, createEvent, deleteEvent, loading, error } = useCalendarStore();

    const [currentDate, setCurrentDate] = useState(new Date());
    const [view, setView] = useState('month');
    const [showNewEventModal, setShowNewEventModal] = useState(false);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [eventToDelete, setEventToDelete] = useState(null);
    const [filterType, setFilterType] = useState('all');
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});

    const [formData, setFormData] = useState(INITIAL_EVENT_FORM);

    const handleFieldChange = (field, value) => {
        const { form, errors } = updateFieldAndClearError(formData, fieldErrors, field, value);
        setFormData(form);
        setFieldErrors(errors);
    };

    const loadWindow = useCallback(() => {
        const start = startOfMonth(subMonths(currentDate, 1));
        const end = endOfMonth(addMonths(currentDate, 1));
        fetchEvents(start.toISOString(), end.toISOString());
    }, [fetchEvents, currentDate]);

    useEffect(() => {
        loadWindow();
    }, [loadWindow]);

    const handlePrev = () => {
        if (view === 'month' || view === 'agenda') setCurrentDate(subMonths(currentDate, 1));
        else if (view === 'week') setCurrentDate(subWeeks(currentDate, 1));
        else setCurrentDate(subDays(currentDate, 1));
    };

    const handleNext = () => {
        if (view === 'month' || view === 'agenda') setCurrentDate(addMonths(currentDate, 1));
        else if (view === 'week') setCurrentDate(addWeeks(currentDate, 1));
        else setCurrentDate(addDays(currentDate, 1));
    };

    const goToday = () => setCurrentDate(new Date());

    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const monthDays = eachDayOfInterval({
        start: startOfWeek(monthStart),
        end: endOfWeek(monthEnd),
    });

    const weekDays = eachDayOfInterval({
        start: startOfWeek(currentDate),
        end: endOfWeek(currentDate),
    });

    const filteredEvents = events.filter((ev) => {
        if (filterType === 'my') {
            const uid = user?._id;
            return (
                ev.createdBy?._id === uid ||
                ev.attendees?.some((a) => a.user?._id === uid)
            );
        }
        return true;
    });

    const dayEventsList = filteredEvents
        .filter((e) => isSameDay(new Date(e.startTime), currentDate))
        .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

    const upcomingEvents = [...filteredEvents]
        .filter((e) => new Date(e.startTime) >= new Date())
        .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

    const handleCreateSubmit = async (e) => {
        e.preventDefault();
        const errors = validateCalendarEventForm(formData);
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }
        setFieldErrors({});
        setSaving(true);
        try {
            await createEvent(buildEventPayload(formData));
            toast.success('Event scheduled');
            setShowNewEventModal(false);
            setFormData(INITIAL_EVENT_FORM);
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to schedule event';
            setFieldErrors({ submit: msg });
            toast.error(msg);
        } finally {
            setSaving(false);
        }
    };

    const confirmDeleteEvent = async () => {
        if (!eventToDelete) return;
        setDeleting(true);
        try {
            await deleteEvent(eventToDelete._id);
            toast.success('Event deleted');
            if (selectedEvent?._id === eventToDelete._id) setSelectedEvent(null);
            setEventToDelete(null);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete event');
        } finally {
            setDeleting(false);
        }
    };

    const canDeleteSelected =
        selectedEvent && (isAdmin || selectedEvent.createdBy?._id === user?._id);

    return (
        <div className="space-y-4 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] text-ink leading-tight">
                        Calendar
                    </h1>
                    <p className="text-body text-muted mt-0.5">
                        Coordinate meetings, deadlines, and workspace schedules.
                    </p>
                </div>

                <Button
                    variant="primary"
                    leftIcon={<Plus className="w-4 h-4" strokeWidth={2} />}
                    onClick={() => {
                        setFieldErrors({});
                        setShowNewEventModal(true);
                    }}
                >
                    New event
                </Button>
            </div>

            <div className="flex h-[calc(100vh-220px)] min-h-[540px] rounded-card border border-line bg-card overflow-hidden">
                {/* Left Sidebar: Filters & Legend */}
                <aside className="hidden lg:flex w-60 flex-col bg-sheet border-r border-line p-4 space-y-6 shrink-0">
                    <div>
                        <h3 className="text-[11px] font-bold text-muted uppercase tracking-wider mb-2.5">
                            View filters
                        </h3>
                        <div className="space-y-1">
                            <label className="flex items-center gap-2.5 p-2 hover:bg-hover rounded-row cursor-pointer transition-colors">
                                <input
                                    type="radio"
                                    name="cal-filter"
                                    checked={filterType === 'all'}
                                    onChange={() => setFilterType('all')}
                                    className="accent-brand w-4 h-4"
                                />
                                <span className="text-sm font-medium text-ink">All org events</span>
                            </label>
                            <label className="flex items-center gap-2.5 p-2 hover:bg-hover rounded-row cursor-pointer transition-colors">
                                <input
                                    type="radio"
                                    name="cal-filter"
                                    checked={filterType === 'my'}
                                    onChange={() => setFilterType('my')}
                                    className="accent-brand w-4 h-4"
                                />
                                <span className="text-sm font-medium text-ink">My schedule</span>
                            </label>
                        </div>
                    </div>

                    <div>
                        <h3 className="text-[11px] font-bold text-muted uppercase tracking-wider mb-2.5">
                            Event types
                        </h3>
                        <div className="space-y-2 text-sm text-ink">
                            <div className="flex items-center gap-2.5 px-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-brand shrink-0" />
                                <span>Meetings</span>
                            </div>
                            <div className="flex items-center gap-2.5 px-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-coral shrink-0" />
                                <span>Deadlines</span>
                            </div>
                            <div className="flex items-center gap-2.5 px-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-brand-tint shrink-0" />
                                <span>Holidays &amp; training</span>
                            </div>
                            <div className="flex items-center gap-2.5 px-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-muted shrink-0" />
                                <span>Leave &amp; interviews</span>
                            </div>
                        </div>
                    </div>
                </aside>

                {/* Center Grid */}
                <div className="flex-1 flex flex-col min-w-0 bg-card">
                    <header className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-line shrink-0">
                        <div className="flex items-center gap-3">
                            <Button variant="secondary" size="sm" onClick={goToday}>
                                Today
                            </Button>
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    aria-label="Previous period"
                                    onClick={handlePrev}
                                    className="p-1.5 hover:bg-hover rounded-row text-muted hover:text-ink transition-colors"
                                >
                                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <button
                                    type="button"
                                    aria-label="Next period"
                                    onClick={handleNext}
                                    className="p-1.5 hover:bg-hover rounded-row text-muted hover:text-ink transition-colors"
                                >
                                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                                </button>
                            </div>
                            <h2 className="text-base sm:text-lg font-bold text-ink">
                                {view === 'day'
                                    ? format(currentDate, 'EEEE, MMM d, yyyy')
                                    : format(currentDate, 'MMMM yyyy')}
                            </h2>
                        </div>

                        <SegmentedControl options={VIEW_OPTIONS} value={view} onChange={setView} />
                    </header>

                    <div className="flex-1 flex flex-col overflow-hidden bg-sheet">
                        {loading ? (
                            <div className="p-6 space-y-3">
                                <Skeleton variant="card" height="120px" />
                                <Skeleton variant="card" height="120px" />
                            </div>
                        ) : error ? (
                            <div className="p-6">
                                <ErrorState
                                    title="Could not load events"
                                    message={error}
                                    onRetry={loadWindow}
                                />
                            </div>
                        ) : view === 'month' ? (
                            <>
                                <div className="grid grid-cols-7 border-b border-line bg-card shrink-0">
                                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                                        <div
                                            key={d}
                                            className="py-2.5 text-center text-[11px] font-bold text-muted uppercase tracking-wider"
                                        >
                                            {d}
                                        </div>
                                    ))}
                                </div>
                                <div className="flex-1 grid grid-cols-7 auto-rows-fr overflow-y-auto">
                                    {monthDays.map((day) => {
                                        const dayEvents = filteredEvents.filter((e) =>
                                            isSameDay(new Date(e.startTime), day)
                                        );
                                        return (
                                            <div
                                                key={day.toISOString()}
                                                onClick={() => {
                                                    setCurrentDate(day);
                                                    setShowNewEventModal(true);
                                                }}
                                                className={`min-h-[92px] border-b border-r border-line p-2 transition-colors hover:bg-hover/60 cursor-pointer ${
                                                    !isSameMonth(day, monthStart) ? 'opacity-45' : ''
                                                } ${isToday(day) ? 'bg-pill-blue-bg/30' : ''}`}
                                            >
                                                <div
                                                    className={`w-7 h-7 flex items-center justify-center rounded-full text-xs font-bold mb-1 ${
                                                        isToday(day)
                                                            ? 'bg-brand text-white'
                                                            : 'text-muted'
                                                    }`}
                                                >
                                                    {format(day, 'd')}
                                                </div>
                                                <div className="space-y-1">
                                                    {dayEvents.slice(0, 3).map((ev) => (
                                                        <button
                                                            type="button"
                                                            key={ev._id}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedEvent(ev);
                                                            }}
                                                            className={`w-full text-left text-[11px] font-medium truncate px-1.5 py-0.5 rounded border ${getEventBadgeStyle(
                                                                ev.type
                                                            )}`}
                                                            title={ev.title}
                                                        >
                                                            {format(new Date(ev.startTime), 'HH:mm')} · {ev.title}
                                                        </button>
                                                    ))}
                                                    {dayEvents.length > 3 && (
                                                        <div className="text-[10px] text-muted pl-1 font-semibold">
                                                            +{dayEvents.length - 3} more
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        ) : view === 'week' ? (
                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-line overflow-y-auto">
                                {weekDays.map((day) => {
                                    const dayEvs = filteredEvents.filter((e) =>
                                        isSameDay(new Date(e.startTime), day)
                                    );
                                    return (
                                        <div key={day.toISOString()} className="p-3 space-y-2">
                                            <div className="flex items-center justify-between border-b border-line pb-2">
                                                <span className="text-xs font-bold uppercase text-muted">
                                                    {format(day, 'EEE')}
                                                </span>
                                                <span
                                                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                                                        isToday(day)
                                                            ? 'bg-brand text-white'
                                                            : 'text-ink'
                                                    }`}
                                                >
                                                    {format(day, 'd')}
                                                </span>
                                            </div>
                                            {dayEvs.length === 0 ? (
                                                <p className="text-xs text-muted py-2">No events</p>
                                            ) : (
                                                <div className="space-y-1.5">
                                                    {dayEvs.map((ev) => (
                                                        <button
                                                            type="button"
                                                            key={ev._id}
                                                            onClick={() => setSelectedEvent(ev)}
                                                            className={`w-full text-left p-2 rounded-row border text-xs font-medium ${getEventBadgeStyle(
                                                                ev.type
                                                            )}`}
                                                        >
                                                            <div className="font-bold truncate">
                                                                {ev.title}
                                                            </div>
                                                            <div className="opacity-85">
                                                                {format(new Date(ev.startTime), 'h:mm a')}
                                                            </div>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : view === 'day' ? (
                            <div className="flex-1 overflow-y-auto p-5">
                                {dayEventsList.length === 0 ? (
                                    <EmptyState
                                        variant="events"
                                        title="No events scheduled"
                                        description={`Your schedule for ${format(
                                            currentDate,
                                            'MMMM d'
                                        )} is completely clear.`}
                                        actionLabel="Schedule event"
                                        onAction={() => setShowNewEventModal(true)}
                                    />
                                ) : (
                                    <div className="space-y-3 max-w-2xl mx-auto">
                                        {dayEventsList.map((ev) => (
                                            <button
                                                type="button"
                                                key={ev._id}
                                                onClick={() => setSelectedEvent(ev)}
                                                className="w-full text-left p-4 rounded-card bg-card border border-line hover:bg-hover transition-colors flex items-center justify-between gap-4"
                                            >
                                                <div>
                                                    <div className="text-xs font-semibold text-pill-blue-text">
                                                        {format(new Date(ev.startTime), 'h:mm a')} –{' '}
                                                        {format(new Date(ev.endTime), 'h:mm a')}
                                                    </div>
                                                    <div className="text-base font-bold text-ink mt-0.5">
                                                        {ev.title}
                                                    </div>
                                                </div>
                                                <Pill
                                                    variant={
                                                        ev.type === 'Deadline' ? 'blocked' : 'approval'
                                                    }
                                                >
                                                    {ev.type}
                                                </Pill>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="flex-1 overflow-y-auto p-5">
                                {upcomingEvents.length === 0 ? (
                                    <EmptyState
                                        variant="events"
                                        title="No upcoming events"
                                        description="Create a meeting, deadline, or review session to get started."
                                        actionLabel="New event"
                                        onAction={() => setShowNewEventModal(true)}
                                    />
                                ) : (
                                    <div className="space-y-2.5 max-w-3xl mx-auto">
                                        {upcomingEvents.map((ev) => (
                                            <button
                                                type="button"
                                                key={ev._id}
                                                onClick={() => setSelectedEvent(ev)}
                                                className="w-full text-left p-4 rounded-card bg-card border border-line hover:bg-hover transition-colors flex items-center justify-between gap-4"
                                            >
                                                <div className="min-w-0">
                                                    <div className="text-xs font-semibold text-pill-blue-text">
                                                        {format(new Date(ev.startTime), 'EEE, MMM d · h:mm a')}
                                                    </div>
                                                    <div className="text-sm font-bold text-ink truncate mt-0.5">
                                                        {ev.title}
                                                    </div>
                                                </div>
                                                <Pill
                                                    variant={
                                                        ev.type === 'Deadline' ? 'blocked' : 'neutral'
                                                    }
                                                >
                                                    {ev.type}
                                                </Pill>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Detail / Upcoming Rail */}
                <aside className="hidden xl:flex w-72 flex-col bg-sheet border-l border-line p-4 overflow-y-auto shrink-0">
                    {selectedEvent ? (
                        <div className="space-y-5">
                            <div className="flex items-start justify-between gap-2">
                                <Pill variant={selectedEvent.type === 'Deadline' ? 'blocked' : 'approval'}>
                                    {selectedEvent.type}
                                </Pill>
                                <button
                                    type="button"
                                    aria-label="Close event details"
                                    onClick={() => setSelectedEvent(null)}
                                    className="p-1 text-muted hover:text-ink rounded"
                                >
                                    <X className="w-4 h-4" aria-hidden="true" />
                                </button>
                            </div>

                            <div>
                                <h3 className="text-lg font-bold text-ink leading-snug">
                                    {selectedEvent.title}
                                </h3>
                                <div className="flex items-center gap-2 text-xs text-muted mt-2">
                                    <Clock className="w-3.5 h-3.5 text-pill-blue-text" aria-hidden="true" />
                                    <span>
                                        {format(new Date(selectedEvent.startTime), 'MMM d, yyyy · h:mm a')}
                                    </span>
                                </div>
                            </div>

                            {selectedEvent.meetingLink && (
                                <a
                                    href={selectedEvent.meetingLink}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center justify-center gap-2 w-full h-control-sm px-3 bg-brand hover:bg-brand-dark text-white rounded-btn text-xs font-semibold transition-colors"
                                >
                                    <Video className="w-3.5 h-3.5" aria-hidden="true" />
                                    Join meeting
                                </a>
                            )}

                            {selectedEvent.description && (
                                <div className="p-3 rounded-row bg-card border border-line text-xs text-ink leading-relaxed">
                                    {selectedEvent.description}
                                </div>
                            )}

                            {selectedEvent.attendees?.length > 0 && (
                                <div className="space-y-2.5">
                                    <h4 className="text-[11px] font-bold text-muted uppercase tracking-wider flex items-center gap-1.5">
                                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                                        Attendees ({selectedEvent.attendees.length})
                                    </h4>
                                    {selectedEvent.attendees.map((a) => (
                                        <div key={a.user?._id} className="flex items-center gap-2.5">
                                            <Avatar
                                                userId={a.user?._id}
                                                src={a.user?.avatar}
                                                name={a.user?.name || 'User'}
                                                size="xs"
                                            />
                                            <div className="flex-1 min-w-0">
                                                <div className="text-xs font-semibold text-ink truncate">
                                                    {a.user?.name}
                                                </div>
                                                <div className="text-[10px] text-muted uppercase">
                                                    {a.status}
                                                </div>
                                            </div>
                                            {a.status === 'accepted' ? (
                                                <Check className="w-3.5 h-3.5 text-pill-blue-text" aria-hidden="true" />
                                            ) : (
                                                <Clock className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {canDeleteSelected && (
                                <div className="pt-3 border-t border-line">
                                    <Button
                                        variant="danger"
                                        size="sm"
                                        className="w-full"
                                        leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                                        onClick={() => setEventToDelete(selectedEvent)}
                                    >
                                        Delete event
                                    </Button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-muted border-b border-line pb-3">
                                Upcoming schedule
                            </h3>
                            {upcomingEvents.length === 0 ? (
                                <EmptyState
                                    variant="events"
                                    title="All clear"
                                    description="No upcoming calendar events."
                                    className="p-4"
                                />
                            ) : (
                                <div className="space-y-2.5">
                                    {upcomingEvents.slice(0, 5).map((ev) => (
                                        <button
                                            type="button"
                                            key={ev._id}
                                            onClick={() => setSelectedEvent(ev)}
                                            className="w-full text-left bg-card border border-line p-3 rounded-row hover:bg-hover transition-colors"
                                        >
                                            <div className="text-[11px] font-bold text-pill-blue-text">
                                                {format(new Date(ev.startTime), 'MMM d · h:mm a')}
                                            </div>
                                            <div className="text-sm font-semibold text-ink truncate mt-0.5">
                                                {ev.title}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </aside>
            </div>

            {/* New Event Modal */}
            <Modal
                isOpen={showNewEventModal}
                onClose={() => setShowNewEventModal(false)}
                title="Schedule event"
                maxWidth="max-w-lg"
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setShowNewEventModal(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="new-event-form"
                            variant="primary"
                            loading={saving}
                        >
                            Schedule event
                        </Button>
                    </>
                }
            >
                <form id="new-event-form" onSubmit={handleCreateSubmit} className="space-y-4" noValidate>
                    {fieldErrors.submit && (
                        <p role="alert" aria-live="polite" className="text-xs text-coral">
                            {fieldErrors.submit}
                        </p>
                    )}

                    <Input
                        id="event-title"
                        name="title"
                        label="Event title"
                        required
                        placeholder="e.g., Weekly review sync"
                        value={formData.title}
                        error={fieldErrors.title}
                        onChange={(e) => handleFieldChange('title', e.target.value)}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Select
                            id="event-type"
                            name="type"
                            label="Type"
                            value={formData.type}
                            options={EVENT_TYPE_OPTIONS}
                            onChange={(e) => handleFieldChange('type', e.target.value)}
                        />
                        <Select
                            id="event-visibility"
                            name="visibility"
                            label="Visibility"
                            value={formData.visibility}
                            options={VISIBILITY_OPTIONS}
                            onChange={(e) => handleFieldChange('visibility', e.target.value)}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <span className="text-meta font-medium text-ink">Start time</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <Input
                                id="event-start-date"
                                name="startDate"
                                type="date"
                                aria-label="Start date"
                                required
                                value={formData.startDate}
                                aria-invalid={Boolean(fieldErrors.start)}
                                onChange={(e) => handleFieldChange('startDate', e.target.value)}
                            />
                            <Input
                                id="event-start-time"
                                name="startTime"
                                type="time"
                                aria-label="Start time"
                                required
                                value={formData.startClock}
                                aria-invalid={Boolean(fieldErrors.start)}
                                onChange={(e) => handleFieldChange('startClock', e.target.value)}
                            />
                        </div>
                        {fieldErrors.start && (
                            <p role="alert" className="text-meta text-coral">
                                {fieldErrors.start}
                            </p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <span className="text-meta font-medium text-ink">End time</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <Input
                                id="event-end-date"
                                name="endDate"
                                type="date"
                                aria-label="End date"
                                required
                                value={formData.endDate}
                                aria-invalid={Boolean(fieldErrors.end)}
                                onChange={(e) => handleFieldChange('endDate', e.target.value)}
                            />
                            <Input
                                id="event-end-time"
                                name="endTime"
                                type="time"
                                aria-label="End time"
                                required
                                value={formData.endClock}
                                aria-invalid={Boolean(fieldErrors.end)}
                                onChange={(e) => handleFieldChange('endClock', e.target.value)}
                            />
                        </div>
                        {fieldErrors.end && (
                            <p role="alert" className="text-meta text-coral">
                                {fieldErrors.end}
                            </p>
                        )}
                    </div>

                    <Input
                        id="event-link"
                        name="meetingLink"
                        type="url"
                        label="Meeting link (optional)"
                        leftIcon={<Video className="w-4 h-4" aria-hidden="true" />}
                        placeholder="https://meet.example.com/room"
                        value={formData.meetingLink}
                        onChange={(e) => handleFieldChange('meetingLink', e.target.value)}
                    />

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="event-description" className="text-meta font-medium text-ink">
                            Description
                        </label>
                        <textarea
                            id="event-description"
                            name="description"
                            rows={3}
                            value={formData.description}
                            onChange={(e) => handleFieldChange('description', e.target.value)}
                            placeholder="Agenda or notes..."
                            className="w-full px-3.5 py-2.5 text-body rounded-row bg-card text-ink placeholder:text-muted border border-line focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                        />
                    </div>
                </form>
            </Modal>

            {/* Confirm Delete Event Modal */}
            <Modal
                isOpen={Boolean(eventToDelete)}
                onClose={() => setEventToDelete(null)}
                title="Delete calendar event?"
                description={`Remove "${eventToDelete?.title}" from the workspace calendar?`}
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setEventToDelete(null)}>
                            Cancel
                        </Button>
                        <Button variant="danger" loading={deleting} onClick={confirmDeleteEvent}>
                            Delete event
                        </Button>
                    </>
                }
            >
                <p className="text-sm text-muted">
                    This removes the event for all invited attendees.
                </p>
            </Modal>
        </div>
    );
}
