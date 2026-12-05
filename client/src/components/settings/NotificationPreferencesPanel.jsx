import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { Bell, Save } from 'lucide-react';
import api from '../../services/api';
import { getTimezonesList } from '../../utils/timezones';
import { Button, Card, PanelHeader, Select, Skeleton } from '../ui';

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, h) => ({
    value: String(h),
    label: `${String(h).padStart(2, '0')}:00`,
}));

const NOTIFICATION_TYPES = [
    { key: 'ACTION_REQUIRED', label: 'Approval & Action Required' },
    { key: 'WARNING', label: 'Warnings, Rejections & Incidents' },
    { key: 'SUCCESS', label: 'Approvals & Gate Cleared' },
    { key: 'INFO', label: 'Assignments, Mentions & Updates' },
];

export function NotificationPreferencesPanel({ initialPreference = null, onSaveRequest = null }) {
    const [loading, setLoading] = useState(!initialPreference);
    const [saving, setSaving] = useState(false);
    const [quietHoursStart, setQuietHoursStart] = useState(
        initialPreference?.quietHoursStart ?? 22
    );
    const [quietHoursEnd, setQuietHoursEnd] = useState(initialPreference?.quietHoursEnd ?? 8);
    const [timezone, setTimezone] = useState(initialPreference?.timezone ?? 'UTC');
    const [emailEnabled, setEmailEnabled] = useState(initialPreference?.emailEnabled ?? true);
    const [batchWindowMinutes, setBatchWindowMinutes] = useState(
        initialPreference?.batchWindowMinutes ?? 60
    );
    const [preferences, setPreferences] = useState(initialPreference?.preferences ?? {});

    const timezones = getTimezonesList();

    useEffect(() => {
        if (initialPreference) return;
        let cancelled = false;
        (async () => {
            try {
                const { data } = await api.get('/notification-preferences');
                const pref = data?.data?.preference;
                if (!cancelled && pref) {
                    setQuietHoursStart(pref.quietHoursStart ?? 22);
                    setQuietHoursEnd(pref.quietHoursEnd ?? 8);
                    setTimezone(pref.timezone || 'UTC');
                    setEmailEnabled(pref.emailEnabled ?? true);
                    setBatchWindowMinutes(pref.batchWindowMinutes ?? 60);
                    setPreferences(pref.preferences || {});
                }
            } catch {
                // ignore in offline/unauthenticated render
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [initialPreference]);

    const handleOverrideChange = (typeKey, field, value) => {
        setPreferences((prev) => {
            const current = { ...(prev[typeKey] || {}) };
            if (!value) {
                delete current[field];
            } else {
                current[field] = value;
            }
            const next = { ...prev };
            if (Object.keys(current).length === 0) {
                delete next[typeKey];
            } else {
                next[typeKey] = current;
            }
            return next;
        });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        const payload = {
            quietHoursStart: Number(quietHoursStart),
            quietHoursEnd: Number(quietHoursEnd),
            timezone,
            emailEnabled,
            batchWindowMinutes: Number(batchWindowMinutes),
            preferences,
        };
        try {
            if (onSaveRequest) {
                await onSaveRequest(payload);
            } else {
                await api.patch('/notification-preferences', payload);
            }
            toast.success('Notification preferences saved');
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Could not save notification preferences');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <Skeleton variant="card" height={340} />;
    }

    return (
        <Card>
            <PanelHeader
                title="Smart Notifications"
                meta="Control quiet hours, email digest, batching, and per-type overrides"
            />
            <form onSubmit={handleSave} className="space-y-6 mt-4">
                {/* Master Email Toggle */}
                <div className="flex items-center justify-between gap-4 p-4 rounded-row bg-hover border border-line">
                    <div className="flex items-center gap-3">
                        <Bell className="w-5 h-5 text-brand" aria-hidden="true" />
                        <div>
                            <label htmlFor="notif-email-enabled" className="text-body font-bold text-ink cursor-pointer">
                                Email notifications
                            </label>
                            <p className="text-[12px] text-muted">
                                Send urgent alerts, batch summaries, and weekly digests via email.
                            </p>
                        </div>
                    </div>
                    <input
                        id="notif-email-enabled"
                        type="checkbox"
                        checked={emailEnabled}
                        onChange={(e) => setEmailEnabled(e.target.checked)}
                        className="w-4 h-4 accent-brand cursor-pointer"
                    />
                </div>

                {/* Quiet Hours & Timezone */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Select
                        label="Quiet hours start"
                        value={String(quietHoursStart)}
                        onChange={(e) => setQuietHoursStart(Number(e.target.value))}
                        options={HOUR_OPTIONS}
                    />
                    <Select
                        label="Quiet hours end"
                        value={String(quietHoursEnd)}
                        onChange={(e) => setQuietHoursEnd(Number(e.target.value))}
                        options={HOUR_OPTIONS}
                    />
                    <Select
                        label="Timezone"
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        options={timezones.map((tz) => ({ value: tz, label: tz }))}
                    />
                </div>

                {/* Batch Window Slider */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between text-body">
                        <label htmlFor="notif-batch-window" className="font-semibold text-ink">
                            Batch window
                        </label>
                        <span className="font-mono text-[13px] font-bold text-brand tabular-nums">
                            {batchWindowMinutes} min
                        </span>
                    </div>
                    <input
                        id="notif-batch-window"
                        type="range"
                        min={15}
                        max={240}
                        step={15}
                        value={batchWindowMinutes}
                        onChange={(e) => setBatchWindowMinutes(Number(e.target.value))}
                        className="w-full accent-brand cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] text-muted">
                        <span>15m (frequent)</span>
                        <span>60m (default)</span>
                        <span>240m (4h)</span>
                    </div>
                </div>

                {/* Per-Type Overrides Table */}
                <div className="space-y-2">
                    <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted">
                        Per-type overrides
                    </div>
                    <div className="overflow-x-auto border border-line rounded-row">
                        <table className="w-full text-left border-collapse text-body">
                            <thead className="bg-hover border-b border-line text-[11px] uppercase tracking-[0.08em] text-muted">
                                <tr>
                                    <th className="py-2.5 px-3">Notification Type</th>
                                    <th className="py-2.5 px-3">Priority</th>
                                    <th className="py-2.5 px-3">Channel</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                                {NOTIFICATION_TYPES.map((nt) => {
                                    const ov = preferences[nt.key] || {};
                                    return (
                                        <tr key={nt.key}>
                                            <td className="py-2.5 px-3 font-medium text-ink">
                                                {nt.label}
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <Select
                                                    aria-label={`${nt.label} priority`}
                                                    value={ov.priority || ''}
                                                    onChange={(e) =>
                                                        handleOverrideChange(
                                                            nt.key,
                                                            'priority',
                                                            e.target.value
                                                        )
                                                    }
                                                    options={[
                                                        { value: '', label: 'Default' },
                                                        { value: 'urgent', label: 'Urgent' },
                                                        { value: 'normal', label: 'Normal' },
                                                        { value: 'low', label: 'Low (digest)' },
                                                    ]}
                                                />
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <Select
                                                    aria-label={`${nt.label} channel`}
                                                    value={ov.channel || ''}
                                                    onChange={(e) =>
                                                        handleOverrideChange(
                                                            nt.key,
                                                            'channel',
                                                            e.target.value
                                                        )
                                                    }
                                                    options={[
                                                        { value: '', label: 'Default' },
                                                        { value: 'in_app', label: 'In-app only' },
                                                        { value: 'email', label: 'Email only' },
                                                        { value: 'both', label: 'Both' },
                                                    ]}
                                                />
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="flex justify-end">
                    <Button
                        type="submit"
                        variant="primary"
                        loading={saving}
                        leftIcon={<Save className="w-4 h-4" aria-hidden="true" />}
                    >
                        Save preferences
                    </Button>
                </div>
            </form>
        </Card>
    );
}

export default NotificationPreferencesPanel;
