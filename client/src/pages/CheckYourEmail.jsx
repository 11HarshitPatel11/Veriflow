import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, RefreshCw, LogOut, CheckCircle } from 'lucide-react';
import { toast } from 'react-hot-toast';

import api from '../services/api';
import useAuthStore from '../store/authStore';
import AuthSplitLayout from '../components/auth/AuthSplitLayout';
import LoadingButton from '../components/common/LoadingButton';

export const CheckYourEmail = () => {
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();
    const [resending, setResending] = useState(false);
    const [resent, setResent] = useState(false);

    const handleResend = async () => {
        if (!user?.email) {
            toast.error('No email address found. Please log in again.');
            navigate('/login');
            return;
        }

        setResending(true);
        try {
            await api.post('/auth/resend-verification', { email: user.email });
            setResent(true);
            toast.success('Verification link sent! Check your inbox or spam folder.');
        } catch (error) {
            toast.error(
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Failed to resend verification email'
            );
        } finally {
            setResending(false);
        }
    };

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <AuthSplitLayout>
            <div className="bg-card border border-line rounded-card p-6 sm:p-8 shadow-sm text-center space-y-5">
                <div className="w-14 h-14 bg-pill-blue-bg border border-brand/25 rounded-card flex items-center justify-center mx-auto">
                    <Mail className="w-7 h-7 text-pill-blue-text" aria-hidden="true" />
                </div>

                <div>
                    <h1 className="text-2xl font-bold text-ink">Check your email</h1>
                    <p className="text-muted text-sm mt-2">
                        We sent a verification link to{' '}
                        <span className="text-ink font-semibold">{user?.email || 'your email'}</span>.
                        Click the link in the message to activate your account.
                    </p>
                </div>

                {resent && (
                    <div
                        role="status"
                        aria-live="polite"
                        className="p-3 bg-pill-blue-bg border border-brand/25 rounded-row text-pill-blue-text text-xs font-medium flex items-center justify-center gap-2"
                    >
                        <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>A fresh verification link has been sent to your email.</span>
                    </div>
                )}

                <div className="pt-2 space-y-3">
                    <LoadingButton
                        type="button"
                        variant="primary"
                        loading={resending}
                        loadingText="Sending email..."
                        icon={RefreshCw}
                        onClick={handleResend}
                        className="w-full"
                    >
                        Resend verification email
                    </LoadingButton>

                    <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full h-control-md text-xs font-medium text-muted hover:text-ink hover:bg-hover rounded-btn transition-colors flex items-center justify-center gap-1.5"
                    >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>Sign in with another account</span>
                    </button>
                </div>
            </div>
        </AuthSplitLayout>
    );
};

export default CheckYourEmail;
