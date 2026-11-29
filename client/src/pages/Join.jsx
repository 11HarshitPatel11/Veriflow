import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle, XCircle, LogIn, UserPlus, GitBranch, Shield, ArrowRight } from 'lucide-react';
import { toast } from 'react-hot-toast';

import api from '../services/api';
import useAuthStore from '../store/authStore';
import LoadingButton from '../components/common/LoadingButton';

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
            <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
                <div className="w-12 h-12 border-3 border-primary-500/30 border-t-primary-500 rounded-full animate-spin mb-4" />
                <p className="text-slate-400 text-sm">Validating invitation...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 relative overflow-hidden">
                <div className="glass-card max-w-md w-full text-center space-y-6 animate-slide-up">
                    <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-red-500/10">
                        <XCircle className="w-8 h-8 text-red-400" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-white">Invalid Invitation</h2>
                        <p className="text-slate-400 text-sm mt-2">{error}</p>
                    </div>
                    <Link
                        to="/"
                        className="inline-block bg-slate-800 hover:bg-slate-700 text-white px-6 py-2.5 rounded-xl font-medium transition-colors border border-white/10 text-sm"
                    >
                        Go to Home
                    </Link>
                </div>
            </div>
        );
    }

    const orgName = inviteData?.orgId?.name || inviteData?.orgName || 'Workspace';
    const role = inviteData?.role || 'EMPLOYEE';
    const invitedEmail = inviteData?.email;
    const isEmailMismatch = user && invitedEmail && user.email.toLowerCase() !== invitedEmail.toLowerCase();

    return (
        <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary-600/20 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600/20 rounded-full blur-[120px]" />
            </div>

            <div className="w-full max-w-md z-10 space-y-8">
                <div className="text-center">
                    <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 mb-4 group transition-transform hover:scale-105 duration-300 shadow-lg shadow-primary-500/20">
                        <GitBranch className="text-white w-10 h-10" />
                    </div>
                    <h1 className="text-4xl font-bold text-white tracking-tight">Veriflow</h1>
                </div>

                <div className="glass-card text-center space-y-6 animate-slide-up">
                    <div className="w-16 h-16 bg-primary-500/10 border border-primary-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-primary-500/10">
                        <Building2 className="w-8 h-8 text-primary-400" />
                    </div>

                    <div>
                        <h2 className="text-2xl font-bold text-white">Join {orgName}</h2>
                        <p className="text-slate-400 text-sm mt-2">
                            You have been invited to join as{' '}
                            <span className="text-primary-400 font-semibold px-2 py-0.5 rounded-md bg-primary-500/10 border border-primary-500/20">
                                {role}
                            </span>
                        </p>
                    </div>

                    {isEmailMismatch && (
                        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs text-left space-y-2">
                            <p className="font-semibold flex items-center gap-1.5">
                                <Shield className="w-4 h-4 text-amber-400" /> Account mismatch
                            </p>
                            <p>
                                This invite was issued to <strong className="text-white">{invitedEmail}</strong>, but you are currently signed in as <strong className="text-white">{user.email}</strong>.
                            </p>
                            <button
                                type="button"
                                onClick={handleSwitchAccount}
                                className="text-amber-400 hover:text-amber-300 font-medium underline mt-1 block"
                            >
                                Switch to invited account
                            </button>
                        </div>
                    )}

                    {!authToken ? (
                        <div className="space-y-3 pt-2">
                            <p className="text-xs text-slate-400">
                                Please sign in or create an account with <strong className="text-white">{invitedEmail}</strong> to accept.
                            </p>
                            <div className="grid grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={() => {
                                        localStorage.setItem('pendingInviteToken', token);
                                        navigate('/login');
                                    }}
                                    className="py-3 px-4 rounded-xl bg-primary-500 hover:bg-primary-600 text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary-500/20"
                                >
                                    <LogIn className="w-4 h-4" />
                                    Sign In
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        localStorage.setItem('pendingInviteToken', token);
                                        navigate('/register');
                                    }}
                                    className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition-all flex items-center justify-center gap-2 border border-white/10"
                                >
                                    <UserPlus className="w-4 h-4" />
                                    Sign Up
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
                                Accept & Join Workspace
                            </LoadingButton>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Join;
