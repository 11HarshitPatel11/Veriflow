import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { CheckCircle2, XCircle, ArrowRight, RefreshCw, Mail } from 'lucide-react';
import { toast } from 'react-hot-toast';

import api from '../services/api';
import useAuthStore from '../store/authStore';
import LoadingButton from '../components/common/LoadingButton';

export const VerifyEmail = () => {
    const [searchParams] = useSearchParams();
    const rawToken = searchParams.get('token');
    const navigate = useNavigate();
    const { user, checkAuth } = useAuthStore();

    const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
    const [errorMessage, setErrorMessage] = useState('');
    const [resending, setResending] = useState(false);
    const [token] = useState(() => rawToken);

    useEffect(() => {
        // Strip token from the URL immediately so it is not leaked via history/referrer
        if (window.location.search) {
            window.history.replaceState({}, document.title, window.location.pathname);
        }

        const tokenToVerify = token;
        if (!tokenToVerify) {
            setStatus('error');
            setErrorMessage('No verification token found in URL.');
            return;
        }

        let isMounted = true;
        const doVerify = async () => {
            try {
                await api.post('/auth/verify-email', { token: tokenToVerify });
                if (isMounted) {
                    setStatus('success');
                    toast.success('Email verified successfully!');
                    // Refresh auth state to rehydrate emailVerifiedAt
                    await checkAuth();
                }
            } catch (err) {
                if (isMounted) {
                    setStatus('error');
                    setErrorMessage(
                        err.response?.data?.error?.message ||
                        err.response?.data?.message ||
                        'This verification link is invalid or has expired.'
                    );
                }
            }
        };

        doVerify();

        return () => {
            isMounted = false;
        };
    }, [checkAuth, token]);

    const handleResend = async () => {
        if (!user?.email) {
            navigate('/login');
            return;
        }
        setResending(true);
        try {
            await api.post('/auth/resend-verification', { email: user.email });
            toast.success('Fresh verification email sent! Check your inbox.');
        } catch (err) {
            toast.error(
                err.response?.data?.error?.message ||
                err.response?.data?.message ||
                'Failed to resend verification email'
            );
        } finally {
            setResending(false);
        }
    };

    const handleContinue = () => {
        if (!user?.organizations || user.organizations.length === 0) {
            navigate('/onboarding');
        } else {
            navigate('/');
        }
    };

    return (
        <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary-600/20 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/20 rounded-full blur-[120px]" />
            </div>

            <div className="w-full max-w-md z-10">
                <div className="glass-card text-center space-y-6">
                    {status === 'verifying' && (
                        <div className="py-6 space-y-4">
                            <div className="w-12 h-12 border-3 border-primary-500/30 border-t-primary-500 rounded-full animate-spin mx-auto" />
                            <h2 className="text-xl font-bold text-white">Verifying your email...</h2>
                            <p className="text-slate-400 text-sm">Please hold on while we secure your account.</p>
                        </div>
                    )}

                    {status === 'success' && (
                        <div className="space-y-6 animate-slide-up">
                            <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
                                <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                            </div>

                            <div>
                                <h2 className="text-2xl font-bold text-white">Email verified!</h2>
                                <p className="text-slate-400 text-sm mt-2">
                                    Your email address has been verified. You now have full access to create organizations and accept team invitations.
                                </p>
                            </div>

                            <LoadingButton
                                type="button"
                                variant="primary"
                                icon={ArrowRight}
                                onClick={handleContinue}
                                className="w-full"
                            >
                                Continue to Veriflow
                            </LoadingButton>
                        </div>
                    )}

                    {status === 'error' && (
                        <div className="space-y-6 animate-slide-up">
                            <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-red-500/10">
                                <XCircle className="w-8 h-8 text-red-400" />
                            </div>

                            <div>
                                <h2 className="text-2xl font-bold text-white">Verification Failed</h2>
                                <p className="text-slate-400 text-sm mt-2">{errorMessage}</p>
                            </div>

                            <div className="space-y-3">
                                {user?.email ? (
                                    <LoadingButton
                                        type="button"
                                        variant="primary"
                                        icon={RefreshCw}
                                        loading={resending}
                                        loadingText="Resending..."
                                        onClick={handleResend}
                                        className="w-full"
                                    >
                                        Send new verification link
                                    </LoadingButton>
                                ) : (
                                    <Link
                                        to="/login"
                                        className="w-full inline-block bg-primary-500 hover:bg-primary-600 text-white font-semibold py-3 rounded-xl transition-all"
                                    >
                                        Return to Sign In
                                    </Link>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default VerifyEmail;
