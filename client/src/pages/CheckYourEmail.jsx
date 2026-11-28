import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, RefreshCw, LogOut, CheckCircle } from 'lucide-react';
import { toast } from 'react-hot-toast';

import api from '../services/api';
import useAuthStore from '../store/authStore';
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
        <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary-600/20 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600/20 rounded-full blur-[120px]" />
            </div>

            <div className="w-full max-w-md z-10">
                <div className="glass-card text-center space-y-6">
                    <div className="w-16 h-16 bg-primary-500/10 border border-primary-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-primary-500/10">
                        <Mail className="w-8 h-8 text-primary-400" />
                    </div>

                    <div>
                        <h1 className="text-2xl font-bold text-white">Check your email</h1>
                        <p className="text-slate-400 text-sm mt-2">
                            We sent a verification link to{' '}
                            <span className="text-white font-medium">{user?.email || 'your email'}</span>.
                            Please click the link in the message to activate your account.
                        </p>
                    </div>

                    {resent && (
                        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-xs flex items-center justify-center gap-2">
                            <CheckCircle className="w-4 h-4 shrink-0" />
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
                            className="w-full py-2.5 text-xs text-slate-400 hover:text-white transition-colors flex items-center justify-center gap-1.5"
                        >
                            <LogOut className="w-4 h-4" />
                            <span>Sign in with another account</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CheckYourEmail;
