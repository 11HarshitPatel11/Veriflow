import React, { useState, useEffect, useCallback } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import {
    User,
    Settings as SettingsIcon,
    Save,
    Users,
    Bell,
    Shield,
    KeyRound,
    Laptop,
    Smartphone,
    Globe,
    LogOut,
    Trash2,
    Check,
} from 'lucide-react';

import api from '../services/api';
import useAuthStore from '../store/authStore';
import FormField from '../components/common/FormField';
import PasswordInput from '../components/common/PasswordInput';
import LoadingButton from '../components/common/LoadingButton';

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

    const isMobile = uaLower.includes('mobile') || uaLower.includes('android') || uaLower.includes('iphone');
    return { browser, os, isMobile, text: `${browser} on ${os}` };
}

export const Settings = () => {
    const { user, checkAuth } = useAuthStore();
    const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'security'
    const [savingProfile, setSavingProfile] = useState(false);

    // Profile & Delegation State
    const [name, setName] = useState(user?.name || '');
    const [delegationActive, setDelegationActive] = useState(user?.delegationActive || false);
    const [delegatedTo, setDelegatedTo] = useState(user?.delegatedTo?._id || user?.delegatedTo || '');
    const [orgUsers, setOrgUsers] = useState([]);

    // Sessions state
    const [sessions, setSessions] = useState([]);
    const [loadingSessions, setLoadingSessions] = useState(false);
    const [revokingId, setRevokingId] = useState(null);
    const [loggingOutAll, setLoggingOutAll] = useState(false);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const { data } = await api.get('/auth/users');
                setOrgUsers(data.filter((u) => u._id !== user?._id));
            } catch {
                // Ignore if not in an org or endpoint not available
            }
        };
        if (user?._id) {
            fetchUsers();
        }
    }, [user?._id]);

    const fetchSessions = useCallback(async () => {
        setLoadingSessions(true);
        try {
            const { data } = await api.get('/auth/sessions');
            setSessions(data);
        } catch {
            // Ignore if error
        } finally {
            setLoadingSessions(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === 'security') {
            fetchSessions();
        }
    }, [activeTab, fetchSessions]);

    // React Hook Form for Change Password
    const {
        register: registerPassword,
        handleSubmit: handleSubmitPassword,
        reset: resetPasswordForm,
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

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setSavingProfile(true);
        try {
            await api.patch('/auth/me', {
                name,
                delegationActive,
                delegatedTo: delegatedTo || null,
            });
            await checkAuth();
            toast.success('Profile settings updated successfully');
        } catch (error) {
            toast.error(error.response?.data?.error?.message || error.response?.data?.message || 'Failed to update settings');
        } finally {
            setSavingProfile(false);
        }
    };

    const onChangePasswordSubmit = async (values) => {
        try {
            await api.post('/auth/change-password', {
                currentPassword: values.currentPassword,
                newPassword: values.newPassword,
            });
            toast.success('Password changed successfully! All other sessions were revoked.');
            resetPasswordForm();
            fetchSessions();
        } catch (error) {
            toast.error(
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Failed to update password'
            );
        }
    };

    const handleRevokeSession = async (sessionId) => {
        setRevokingId(sessionId);
        try {
            await api.delete(`/auth/sessions/${sessionId}`);
            toast.success('Session revoked');
            setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        } catch (error) {
            toast.error(error.response?.data?.error?.message || error.response?.data?.message || 'Failed to revoke session');
        } finally {
            setRevokingId(null);
        }
    };

    const handleLogoutAllOther = async () => {
        setLoggingOutAll(true);
        try {
            await api.post('/auth/logout-all?keepCurrent=true');
            toast.success('Logged out of all other sessions');
            fetchSessions();
        } catch (error) {
            toast.error(error.response?.data?.error?.message || error.response?.data?.message || 'Failed to log out of other sessions');
        } finally {
            setLoggingOutAll(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto space-y-8 animate-slide-up">
            <div>
                <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                    <SettingsIcon className="w-8 h-8 text-primary-400" /> Settings
                </h1>
                <p className="text-slate-400 mt-2">Manage your profile, team delegation, and security preferences.</p>
            </div>

            {/* Navigation tabs */}
            <div className="flex border-b border-white/10 space-x-6 text-sm font-medium">
                <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className={`pb-4 px-1 flex items-center gap-2 border-b-2 transition-colors ${
                        activeTab === 'profile'
                            ? 'border-primary-500 text-primary-400'
                            : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                >
                    <User className="w-4 h-4" />
                    Profile & Delegation
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('security')}
                    className={`pb-4 px-1 flex items-center gap-2 border-b-2 transition-colors ${
                        activeTab === 'security'
                            ? 'border-primary-500 text-primary-400'
                            : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                >
                    <Shield className="w-4 h-4" />
                    Security & Sessions
                </button>
            </div>

            {activeTab === 'profile' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 animate-slide-up">
                    <div className="md:col-span-2 glass-card space-y-6">
                        <h3 className="text-xl font-bold text-white flex items-center gap-2">
                            <User className="w-5 h-5 text-primary-400" /> User Profile
                        </h3>
                        <form onSubmit={handleSaveProfile} className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-2">Full Name</label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-2">Email Address</label>
                                <input
                                    type="email"
                                    value={user?.email}
                                    disabled
                                    className="w-full bg-slate-900/50 border border-white/5 rounded-xl py-3 px-4 text-slate-500 cursor-not-allowed"
                                />
                            </div>

                            <div className="pt-6 border-t border-white/10">
                                <h3 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
                                    <Users className="w-5 h-5 text-primary-400" /> Leave Delegation
                                </h3>
                                <p className="text-sm text-slate-400 mb-4">
                                    If you are going on leave, you can temporarily delegate your approval powers to another team member to prevent workflow bottlenecks.
                                </p>

                                <div className="flex items-center gap-4 mb-6">
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="sr-only peer"
                                            checked={delegationActive}
                                            onChange={(e) => setDelegationActive(e.target.checked)}
                                        />
                                        <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500" />
                                        <span className="ml-3 text-sm font-medium text-slate-300">Enable Delegation</span>
                                    </label>
                                </div>

                                {delegationActive && (
                                    <div className="space-y-2 animate-slide-up">
                                        <label className="block text-sm font-medium text-slate-400">Delegate To</label>
                                        <select
                                            value={delegatedTo}
                                            onChange={(e) => setDelegatedTo(e.target.value)}
                                            required={delegationActive}
                                            className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                                        >
                                            <option value="">Select a user</option>
                                            {orgUsers.map((u) => (
                                                <option key={u._id} value={u._id}>
                                                    {u.name} ({u.email})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-end pt-4">
                                <LoadingButton
                                    type="submit"
                                    loading={savingProfile}
                                    loadingText="Saving..."
                                    icon={Save}
                                >
                                    Save Changes
                                </LoadingButton>
                            </div>
                        </form>
                    </div>

                    <div className="glass-card h-fit space-y-6">
                        <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
                            <Bell className="w-5 h-5 text-rose-400" /> Notifications
                        </h3>
                        <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                            <h4 className="font-semibold text-white mb-2">Email Approvals</h4>
                            <p className="text-sm text-slate-400">
                                You will receive actionable emails with Approve/Reject buttons when your input is required.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'security' && (
                <div className="space-y-8 animate-slide-up">
                    {/* Password Section */}
                    <div className="glass-card max-w-xl space-y-6">
                        <div>
                            <h3 className="text-xl font-bold text-white flex items-center gap-2">
                                <KeyRound className="w-5 h-5 text-primary-400" /> Change Password
                            </h3>
                            <p className="text-xs text-slate-400 mt-1">
                                Updating your password will automatically log out all your other active sessions.
                            </p>
                        </div>

                        <form onSubmit={handleSubmitPassword(onChangePasswordSubmit)} className="space-y-4" noValidate>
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

                            <div className="pt-2">
                                <LoadingButton
                                    type="submit"
                                    loading={changingPassword}
                                    loadingText="Changing password..."
                                    icon={Save}
                                >
                                    Update Password
                                </LoadingButton>
                            </div>
                        </form>
                    </div>

                    {/* Active Sessions Section */}
                    <div className="glass-card space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/10 pb-4">
                            <div>
                                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                                    <Laptop className="w-5 h-5 text-primary-400" /> Active Sessions
                                </h3>
                                <p className="text-xs text-slate-400 mt-1">
                                    Devices currently logged into your account. Revoke any unrecognized devices.
                                </p>
                            </div>

                            {sessions.length > 1 && (
                                <LoadingButton
                                    type="button"
                                    variant="secondary"
                                    icon={LogOut}
                                    loading={loggingOutAll}
                                    loadingText="Logging out..."
                                    onClick={handleLogoutAllOther}
                                    className="text-xs py-2 px-3 text-red-400 hover:text-red-300"
                                >
                                    Log out all other devices
                                </LoadingButton>
                            )}
                        </div>

                        {loadingSessions ? (
                            <div className="py-8 flex justify-center">
                                <div className="w-8 h-8 border-2 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
                            </div>
                        ) : sessions.length === 0 ? (
                            <p className="text-sm text-slate-400 py-4">No active sessions found.</p>
                        ) : (
                            <div className="divide-y divide-white/5 space-y-3">
                                {sessions.map((sess) => {
                                    const parsed = parseUserAgent(sess.userAgent);
                                    const IconComponent = parsed.isMobile ? Smartphone : Laptop;

                                    return (
                                        <div
                                            key={sess.id}
                                            className="pt-3 flex items-center justify-between gap-4"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 shrink-0">
                                                    <IconComponent className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-semibold text-white">
                                                            {parsed.text}
                                                        </span>
                                                        {sess.isCurrent && (
                                                            <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                                <Check className="w-3 h-3" /> This device
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap gap-x-3">
                                                        <span>IP: {sess.ip}</span>
                                                        {sess.lastUsedAt && (
                                                            <span>
                                                                Last active: {new Date(sess.lastUsedAt).toLocaleString()}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {!sess.isCurrent && (
                                                <button
                                                    type="button"
                                                    disabled={revokingId === sess.id}
                                                    onClick={() => handleRevokeSession(sess.id)}
                                                    className="text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 py-1.5 px-3 rounded-lg border border-red-500/20 transition-all shrink-0 flex items-center gap-1.5 disabled:opacity-50"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                    <span>{revokingId === sess.id ? 'Revoking...' : 'Revoke'}</span>
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Settings;
