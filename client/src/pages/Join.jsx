import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Building2, XCircle, LogIn, UserPlus, Shield, ArrowRight } from 'lucide-react';
import { toast } from 'react-hot-toast';

import api from '../services/api';
import useAuthStore from '../store/authStore';
import AuthSplitLayout from '../components/auth/AuthSplitLayout';
import LoadingButton from '../components/common/LoadingButton';
import { Pill, Skeleton } from '../components/ui';

export const Join = () => {
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token');
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user, token: authToken, checkAuth, setOrg, logout } = useAuthStore();

    const [loading, setLoading] = useState(true);
    const [inviteData, setInviteData] = useState(null);
    const [error, setError] = useState('');
    const [accepting, setAccepting] = useState(false);

    useEffect(() => {
        const validateToken = async () => {
            if (!token) {
                setError('No invitation token provided');
                setLoading(false);
                return;
            }

            try {
                const { data } = await api.get(`/invites/${token}/validate`);
                setInviteData(data.data || data);
            } catch (err) {
                setError(
                    err.response?.data?.error?.message ||
                    err.response?.data?.message ||
                    'Invalid or expired invitation link'
                );
            } finally {
                setLoading(false);
            }
        };

        validateToken();
    }, [token]);

    const handleAccept = async () => {
        if (!authToken || !user) {
            localStorage.setItem('pendingInviteToken', token);
            navigate('/login');
            return;
        }

        if (user.email.toLowerCase() !== inviteData.email.toLowerCase()) {
            toast.error(`Please log in with ${inviteData.email} to accept this invite.`);
            return;
        }

        setAccepting(true);
        try {
            const { data } = await api.post('/invites/accept', { token });
            const acceptedOrgId =
                data?.data?.orgId?._id ||
                data?.data?.orgId ||
                inviteData?.orgId?._id ||
                inviteData?.orgId;

            if (acceptedOrgId) {
                setOrg(acceptedOrgId.toString());
            }

            queryClient.clear();
            localStorage.removeItem('pendingInviteToken');
            await checkAuth();
            toast.success('Successfully joined the organization!');
            navigate('/');
        } catch (err) {
            toast.error(
                err.response?.data?.error?.message ||
                err.response?.data?.message ||
                'Failed to accept invitation'
            );
        } finally {
            setAccepting(false);
        }
    };

    const handleSwitchAccount = async () => {
        localStorage.setItem('pendingInviteToken', token);
        await logout();
        navigate('/login');
    };

    if (loading) {
        return (
            <AuthSplitLayout>
                <div className="bg-card border border-line rounded-card p-6 sm:p-8 shadow-sm space-y-4">
                    <Skeleton variant="text" width="60%" />
                    <Skeleton variant="row" />
                    <Skeleton variant="row" />
                    <p className="text-muted text-xs text-center pt-2">Validating invitation...</p>
                </div>
            </AuthSplitLayout>
        );
    }

    if (error) {
        return (
            <AuthSplitLayout>
                <div className="bg-card border border-line rounded-card p-6 sm:p-8 shadow-sm text-center space-y-5 animate-slide-up">
                    <div className="w-14 h-14 bg-pill-coral-bg border border-coral/25 rounded-card flex items-center justify-center mx-auto">
                        <XCircle className="w-7 h-7 text-coral" aria-hidden="true" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-ink">Invalid invitation</h1>
                        <p className="text-muted text-sm mt-2">{error}</p>
                    </div>
                    <Link
                        to="/"
                        className="inline-flex items-center justify-center w-full h-control-md bg-hover hover:bg-card text-ink px-5 rounded-btn font-semibold transition-colors border border-line text-sm"
                    >
                        Go to Home
                    </Link>
                </div>
            </AuthSplitLayout>
        );
    }

    const orgName = inviteData?.orgId?.name || inviteData?.orgName || 'Workspace';
    const role = inviteData?.role || 'EMPLOYEE';
    const invitedEmail = inviteData?.email;
    const isEmailMismatch = user && invitedEmail && user.email.toLowerCase() !== invitedEmail.toLowerCase();

    return (
        <AuthSplitLayout>
            <div className="bg-card border border-line rounded-card p-6 sm:p-8 shadow-sm text-center space-y-5 animate-slide-up">
                <div className="w-14 h-14 bg-pill-blue-bg border border-brand/25 rounded-card flex items-center justify-center mx-auto">
                    <Building2 className="w-7 h-7 text-pill-blue-text" aria-hidden="true" />
                </div>

                <div className="space-y-2">
                    <h1 className="text-2xl font-bold text-ink">Join {orgName}</h1>
                    <p className="text-muted text-sm flex items-center justify-center gap-2 flex-wrap">
                        <span>You have been invited as</span>
                        <Pill variant="approval">{role}</Pill>
                    </p>
                </div>

                {isEmailMismatch && (
                    <div
                        role="alert"
                        aria-live="polite"
                        className="p-4 rounded-row bg-pill-coral-bg border border-coral/30 text-pill-coral-text text-xs text-left space-y-2"
                    >
                        <p className="font-semibold flex items-center gap-1.5">
                            <Shield className="w-4 h-4 text-coral" aria-hidden="true" /> Account mismatch
                        </p>
                        <p>
                            This invite was issued to <strong className="text-ink">{invitedEmail}</strong>, but you are currently signed in as <strong className="text-ink">{user.email}</strong>.
                        </p>
                        <button
                            type="button"
                            onClick={handleSwitchAccount}
                            className="text-pill-blue-text hover:underline font-semibold mt-1 block"
                        >
                            Switch to invited account
                        </button>
                    </div>
                )}

                {!authToken ? (
                    <div className="space-y-3 pt-2">
                        <p className="text-xs text-muted">
                            Sign in or create an account with <strong className="text-ink">{invitedEmail}</strong> to accept.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    localStorage.setItem('pendingInviteToken', token);
                                    navigate('/login');
                                }}
                                className="h-control-md px-4 rounded-btn bg-brand hover:bg-brand-dark text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2"
                            >
                                <LogIn className="w-4 h-4" aria-hidden="true" />
                                Sign in
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    localStorage.setItem('pendingInviteToken', token);
                                    navigate('/register');
                                }}
                                className="h-control-md px-4 rounded-btn bg-card hover:bg-hover text-ink font-semibold text-sm transition-colors flex items-center justify-center gap-2 border border-line"
                            >
                                <UserPlus className="w-4 h-4" aria-hidden="true" />
                                Sign up
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="pt-2">
                        <LoadingButton
                            type="button"
                            variant="primary"
                            loading={accepting}
                            loadingText="Joining..."
                            disabled={isEmailMismatch}
                            icon={ArrowRight}
                            onClick={handleAccept}
                            className="w-full"
                        >
                            Accept &amp; join workspace
                        </LoadingButton>
                    </div>
                )}
            </div>
        </AuthSplitLayout>
    );
};

export default Join;
