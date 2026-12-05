import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import {
    Save,
    Laptop,
    Smartphone,
    LogOut,
    Trash2,
    Check,
    AlertCircle,
} from 'lucide-react';

import api from '../services/api';
import useAuthStore from '../store/authStore';
import FormField from '../components/common/FormField';
import PasswordInput from '../components/common/PasswordInput';
import LoadingButton from '../components/common/LoadingButton';
import { NotificationPreferencesPanel } from '../components/settings/NotificationPreferencesPanel';
import {
    Button,
    Card,
    EmptyState,
    ErrorState,
    Input,
    Modal,
    PanelHeader,
    Pill,
    SegmentedControl,
    Select,
    Skeleton,
    ThemeToggle,
} from '../components/ui';

const changePasswordSchema = z
    .object({
        currentPassword: z.string().min(1, 'Current password is required'),
        newPassword: z
            .string()
            .min(10, 'New password must be at least 10 characters')
            .max(128, 'Password cannot exceed 128 characters'),
        confirmPassword: z.string().min(1, 'Please confirm your new password'),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: 'Passwords do not match',
        path: ['confirmPassword'],
    })
    .refine((data) => data.currentPassword !== data.newPassword, {
        message: 'New password cannot be the same as your current password',
        path: ['newPassword'],
    });

function parseUserAgent(ua = '') {
    const uaLower = ua.toLowerCase();
    let browser = 'Web Browser';
    let os = 'Unknown OS';

    if (uaLower.includes('edg/')) browser = 'Microsoft Edge';
    else if (uaLower.includes('chrome/')) browser = 'Google Chrome';
    else if (uaLower.includes('firefox/')) browser = 'Mozilla Firefox';
    else if (uaLower.includes('safari/')) browser = 'Safari';

    if (uaLower.includes('windows')) os = 'Windows';
    else if (uaLower.includes('macintosh') || uaLower.includes('mac os')) os = 'macOS';
    else if (uaLower.includes('linux')) os = 'Linux';
    else if (uaLower.includes('android')) os = 'Android';
    else if (uaLower.includes('iphone') || uaLower.includes('ipad')) os = 'iOS';

    const isMobile =
        uaLower.includes('mobile') || uaLower.includes('android') || uaLower.includes('iphone');
    return { browser, os, isMobile, text: `${browser} on ${os}` };
}

const SETTINGS_TABS = [
    { value: 'profile', label: 'Profile & theme' },
    { value: 'security', label: 'Security & sessions' },
    { value: 'notifications', label: 'Notifications' },
];

export const Settings = () => {
    const { user, checkAuth } = useAuthStore();
    const [searchParams, setSearchParams] = useSearchParams();
    const initialTab = searchParams.get('tab');
    const [activeTab, setActiveTab] = useState(
        SETTINGS_TABS.some((t) => t.value === initialTab) ? initialTab : 'profile'
    );

    const handleTabChange = (nextTab) => {
        setActiveTab(nextTab);
        setSearchParams(nextTab === 'profile' ? {} : { tab: nextTab });
    };
    const [savingProfile, setSavingProfile] = useState(false);
    const [profileError, setProfileError] = useState('');

    // Profile & Delegation State
    const [name, setName] = useState(user?.name || '');
    const [delegationActive, setDelegationActive] = useState(user?.delegationActive || false);
    const [delegatedTo, setDelegatedTo] = useState(
        user?.delegatedTo?._id || user?.delegatedTo || ''
    );
    const [orgUsers, setOrgUsers] = useState([]);

    // Sessions state
    const [sessions, setSessions] = useState([]);
    const [loadingSessions, setLoadingSessions] = useState(false);
    const [sessionsError, setSessionsError] = useState('');
    const [sessionToRevoke, setSessionToRevoke] = useState(null);
    const [revokingId, setRevokingId] = useState(null);
    const [confirmLogoutAllOpen, setConfirmLogoutAllOpen] = useState(false);
    const [loggingOutAll, setLoggingOutAll] = useState(false);

    const [passwordServerError, setPasswordServerError] = useState('');
    const passwordErrorRef = useRef(null);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const { data } = await api.get('/auth/users');
                setOrgUsers((data || []).filter((u) => u._id !== user?._id));
            } catch {
                // Ignore if user has no active org list access
            }
        };
        if (user?._id) {
            fetchUsers();
        }
    }, [user?._id]);

    const fetchSessions = useCallback(async () => {
        setLoadingSessions(true);
        setSessionsError('');
        try {
            const { data } = await api.get('/auth/sessions');
            setSessions(data || []);
        } catch (err) {
            setSessionsError(err.response?.data?.message || 'Unable to load active sessions');
        } finally {
            setLoadingSessions(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === 'security') {
            fetchSessions();
        }
    }, [activeTab, fetchSessions]);

    useEffect(() => {
        if (passwordServerError && passwordErrorRef.current) {
            passwordErrorRef.current.focus();
        }
    }, [passwordServerError]);

    const {
        register: registerPassword,
        handleSubmit: handleSubmitPassword,
        reset: resetPasswordForm,
        setFocus: setPasswordFocus,
        control: passwordControl,
        formState: { errors: passwordErrors, isSubmitting: changingPassword },
    } = useForm({
        resolver: zodResolver(changePasswordSchema),
        defaultValues: {
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
        },
    });

    const newPasswordVal = useWatch({ control: passwordControl, name: 'newPassword' });

    const onInvalidPassword = (fieldErrors) => {
        const firstKey = Object.keys(fieldErrors)[0];
        if (firstKey) setPasswordFocus(firstKey);
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setProfileError('');
        if (!name.trim()) {
            setProfileError('Full name is required');
            return;
        }
        setSavingProfile(true);
        try {
            await api.patch('/auth/me', {
                name: name.trim(),
                delegationActive,
                delegatedTo: delegatedTo || null,
            });
            await checkAuth();
            toast.success('Profile settings updated successfully');
        } catch (error) {
            const msg =
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Failed to update settings';
            setProfileError(msg);
            toast.error(msg);
        } finally {
            setSavingProfile(false);
        }
    };

    const onChangePasswordSubmit = async (values) => {
        setPasswordServerError('');
        try {
            await api.post('/auth/change-password', {
                currentPassword: values.currentPassword,
                newPassword: values.newPassword,
            });
            toast.success('Password changed successfully! All other sessions were revoked.');
            resetPasswordForm();
            fetchSessions();
        } catch (error) {
            const msg =
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Failed to update password';
            setPasswordServerError(msg);
            toast.error(msg);
        }
    };

    const confirmRevokeSession = async () => {
        if (!sessionToRevoke) return;
        setRevokingId(sessionToRevoke.id);
        try {
            await api.delete(`/auth/sessions/${sessionToRevoke.id}`);
            toast.success('Session revoked');
            setSessions((prev) => prev.filter((s) => s.id !== sessionToRevoke.id));
            setSessionToRevoke(null);
        } catch (error) {
            toast.error(
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Failed to revoke session'
            );
        } finally {
            setRevokingId(null);
        }
    };

    const confirmLogoutAllOther = async () => {
        setLoggingOutAll(true);
        try {
            await api.post('/auth/logout-all?keepCurrent=true');
            toast.success('Logged out of all other sessions');
            setConfirmLogoutAllOpen(false);
            fetchSessions();
        } catch (error) {
            toast.error(
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Failed to log out of other sessions'
            );
        } finally {
            setLoggingOutAll(false);
        }
    };

    const delegateOptions = [
        { value: '', label: 'Select a teammate' },
        ...orgUsers.map((u) => ({ value: u._id, label: `${u.name} (${u.email})` })),
    ];

    return (
        <div className="max-w-4xl mx-auto space-y-6 animate-fade-in pb-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] text-ink leading-tight">
                        Settings
                    </h1>
                    <p className="text-body text-muted mt-1">
                        Manage your profile, theme preference, delegation, and active sessions.
                    </p>
                </div>

                <SegmentedControl
                    options={SETTINGS_TABS}
                    value={activeTab}
                    onChange={handleTabChange}
                />
            </div>

            {activeTab === 'profile' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Card className="md:col-span-2 space-y-5">
                        <PanelHeader title="User profile & delegation" />

                        {profileError && (
                            <div
                                role="alert"
                                aria-live="polite"
                                className="p-3 rounded-row bg-pill-coral-bg border border-coral/30 text-pill-coral-text flex items-start gap-2 text-xs"
                            >
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-coral" aria-hidden="true" />
                                <span>{profileError}</span>
                            </div>
                        )}

                        <form onSubmit={handleSaveProfile} className="space-y-4">
                            <Input
                                id="settings-name"
                                label="Full name"
                                value={name}
                                onChange={(e) => {
                                    setName(e.target.value);
                                    if (profileError) setProfileError('');
                                }}
                            />

                            <Input
                                id="settings-email"
                                label="Email address"
                                type="email"
                                value={user?.email || ''}
                                disabled
                                helperText="Account email cannot be modified directly."
                            />

                            <div className="pt-4 border-t border-line space-y-4">
                                <div>
                                    <h3 className="text-sm font-bold text-ink">Leave delegation</h3>
                                    <p className="text-xs text-muted mt-0.5">
                                        Delegate approval steps to a teammate while away to prevent bottlenecks.
                                    </p>
                                </div>

                                <label className="inline-flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={delegationActive}
                                        onChange={(e) => setDelegationActive(e.target.checked)}
                                        className="w-4 h-4 rounded border-line accent-brand"
                                    />
                                    <span className="text-sm font-medium text-ink">
                                        Enable approval delegation
                                    </span>
                                </label>

                                {delegationActive && (
                                    <Select
                                        id="settings-delegate-to"
                                        label="Delegate to"
                                        value={delegatedTo}
                                        options={delegateOptions}
                                        required={delegationActive}
                                        onChange={(e) => setDelegatedTo(e.target.value)}
                                    />
                                )}
                            </div>

                            <div className="flex justify-end pt-2">
                                <Button
                                    type="submit"
                                    variant="primary"
                                    loading={savingProfile}
                                    leftIcon={<Save className="w-4 h-4" strokeWidth={1.75} />}
                                >
                                    Save changes
                                </Button>
                            </div>
                        </form>
                    </Card>

                    <div className="space-y-6">
                        <Card className="space-y-4">
                            <PanelHeader title="Appearance" meta="Theme" />
                            <p className="text-xs text-muted">
                                Switch between the default Navy Dark canvas and Light content sheet.
                            </p>
                            <div className="flex items-center justify-between pt-1">
                                <span className="text-sm font-medium text-ink">Interface theme</span>
                                <ThemeToggle />
                            </div>
                        </Card>

                        <Card className="space-y-3">
                            <PanelHeader title="Notifications" />
                            <div className="p-3.5 rounded-row bg-hover/60 border border-line">
                                <h4 className="text-sm font-semibold text-ink mb-1">Email approvals</h4>
                                <p className="text-xs text-muted leading-relaxed">
                                    Receive verification alerts and actionable approval notifications when a gate reaches your role.
                                </p>
                            </div>
                        </Card>
                    </div>
                </div>
            )}

            {activeTab === 'security' && (
                <div className="space-y-6">
                    {/* Change Password */}
                    <Card className="max-w-xl space-y-4">
                        <PanelHeader
                            title="Change password"
                            meta="Revokes other devices"
                        />

                        {passwordServerError && (
                            <div
                                ref={passwordErrorRef}
                                tabIndex={-1}
                                role="alert"
                                aria-live="polite"
                                className="p-3 rounded-row bg-pill-coral-bg border border-coral/30 text-pill-coral-text flex items-start gap-2 text-xs outline-none"
                            >
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-coral" aria-hidden="true" />
                                <span>{passwordServerError}</span>
                            </div>
                        )}

                        <form
                            onSubmit={handleSubmitPassword(onChangePasswordSubmit, onInvalidPassword)}
                            className="space-y-4"
                            noValidate
                        >
                            <FormField
                                label="Current Password"
                                id="settings-current-password"
                                error={passwordErrors.currentPassword}
                                required
                            >
                                <PasswordInput
                                    {...registerPassword('currentPassword')}
                                    id="settings-current-password"
                                    autoComplete="current-password"
                                    placeholder="Current password"
                                />
                            </FormField>

                            <FormField
                                label="New Password"
                                id="settings-new-password"
                                error={passwordErrors.newPassword}
                                description="Minimum 10 characters long"
                                required
                            >
                                <PasswordInput
                                    {...registerPassword('newPassword')}
                                    id="settings-new-password"
                                    value={newPasswordVal}
                                    showStrength={true}
                                    autoComplete="new-password"
                                    placeholder="New secure password"
                                />
                            </FormField>

                            <FormField
                                label="Confirm New Password"
                                id="settings-confirm-password"
                                error={passwordErrors.confirmPassword}
                                required
                            >
                                <PasswordInput
                                    {...registerPassword('confirmPassword')}
                                    id="settings-confirm-password"
                                    autoComplete="new-password"
                                    placeholder="Confirm new password"
                                />
                            </FormField>

                            <div className="pt-1">
                                <LoadingButton
                                    type="submit"
                                    loading={changingPassword}
                                    loadingText="Updating password..."
                                    icon={Save}
                                >
                                    Update password
                                </LoadingButton>
                            </div>
                        </form>
                    </Card>

                    {/* Active Sessions */}
                    <Card className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-line pb-3">
                            <div>
                                <h2 className="text-[17px] font-bold text-ink">Active sessions</h2>
                                <p className="text-xs text-muted mt-0.5">
                                    Devices currently signed into your Veriflow account.
                                </p>
                            </div>

                            {sessions.length > 1 && (
                                <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    leftIcon={<LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />}
                                    onClick={() => setConfirmLogoutAllOpen(true)}
                                >
                                    Log out all other devices
                                </Button>
                            )}
                        </div>

                        {loadingSessions ? (
                            <div className="space-y-3">
                                <Skeleton variant="row" />
                                <Skeleton variant="row" />
                            </div>
                        ) : sessionsError ? (
                            <ErrorState
                                title="Could not load sessions"
                                message={sessionsError}
                                onRetry={fetchSessions}
                            />
                        ) : sessions.length === 0 ? (
                            <EmptyState
                                variant="results"
                                title="No active sessions"
                                description="No active device sessions were reported for this account."
                            />
                        ) : (
                            <div className="divide-y divide-line">
                                {sessions.map((sess) => {
                                    const parsed = parseUserAgent(sess.userAgent);
                                    const IconComponent = parsed.isMobile ? Smartphone : Laptop;

                                    return (
                                        <div
                                            key={sess.id}
                                            className="py-3.5 flex items-center justify-between gap-4"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-10 h-10 rounded-row bg-hover border border-line flex items-center justify-center text-muted shrink-0">
                                                    <IconComponent className="w-4 h-4" aria-hidden="true" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="text-sm font-semibold text-ink">
                                                            {parsed.text}
                                                        </span>
                                                        {sess.isCurrent && (
                                                            <Pill
                                                                variant="approval"
                                                                icon={<Check className="w-3 h-3" />}
                                                            >
                                                                This device
                                                            </Pill>
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-muted mt-0.5 flex flex-wrap gap-x-3">
                                                        <span>IP: {sess.ip}</span>
                                                        {sess.lastUsedAt && (
                                                            <span>
                                                                Last active:{' '}
                                                                {new Date(sess.lastUsedAt).toLocaleString()}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {!sess.isCurrent && (
                                                <Button
                                                    type="button"
                                                    variant="danger"
                                                    size="sm"
                                                    loading={revokingId === sess.id}
                                                    leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                                                    onClick={() => setSessionToRevoke({ ...sess, parsedText: parsed.text })}
                                                >
                                                    Revoke
                                                </Button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </Card>
                </div>
            )}

            {activeTab === 'notifications' && <NotificationPreferencesPanel />}

            {/* Confirm Single Session Revoke Modal */}
            <Modal
                isOpen={Boolean(sessionToRevoke)}
                onClose={() => setSessionToRevoke(null)}
                title="Revoke device session?"
                description={`Sign out ${sessionToRevoke?.parsedText || 'this device'} immediately.`}
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setSessionToRevoke(null)}>
                            Cancel
                        </Button>
                        <Button
                            variant="danger"
                            loading={Boolean(revokingId)}
                            onClick={confirmRevokeSession}
                        >
                            Revoke session
                        </Button>
                    </>
                }
            >
                <p className="text-sm text-muted">
                    Any user on this session will need to authenticate again before accessing Veriflow.
                </p>
            </Modal>

            {/* Confirm Log Out All Other Sessions Modal */}
            <Modal
                isOpen={confirmLogoutAllOpen}
                onClose={() => setConfirmLogoutAllOpen(false)}
                title="Log out all other devices?"
                description="Every device except your current browser session will be signed out immediately."
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setConfirmLogoutAllOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            variant="danger"
                            loading={loggingOutAll}
                            onClick={confirmLogoutAllOther}
                        >
                            Log out all others
                        </Button>
                    </>
                }
            >
                <p className="text-sm text-muted">
                    This action invalidates all other refresh tokens associated with your account.
                </p>
            </Modal>
        </div>
    );
};

export default Settings;
