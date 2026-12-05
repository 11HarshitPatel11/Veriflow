import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { CheckCircle2, XCircle, ArrowRight, RefreshCw } from 'lucide-react';
import { toast } from 'react-hot-toast';

import api from '../services/api';
import useAuthStore from '../store/authStore';
import AuthSplitLayout from '../components/auth/AuthSplitLayout';
import LoadingButton from '../components/common/LoadingButton';

const attemptedTokens = new Set();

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
        if (window.location.search) {
            window.history.replaceState({}, document.title, window.location.pathname);
        }

        const tokenToVerify = token;
        if (!tokenToVerify) {
            setStatus('error');
            setErrorMessage('No verification token found in URL.');
            return;
        }

        if (attemptedTokens.has(tokenToVerify)) {
            return undefined;
        }
        attemptedTokens.add(tokenToVerify);

        let isMounted = true;
        const doVerify = async () => {
            try {
                await api.post('/auth/verify-email', { token: tokenToVerify });
                if (isMounted) {
                    setStatus('success');
                    toast.success('Email verified successfully!');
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
        <AuthSplitLayout>
            <div className="bg-card border border-line rounded-card p-6 sm:p-8 shadow-sm text-center space-y-6">
                {status === 'verifying' && (
                    <div className="py-6 space-y-4">
                        <div className="w-10 h-10 border-2 border-brand/30 border-t-brand rounded-full animate-spin mx-auto" />
                        <h1 className="text-xl font-bold text-ink">Verifying your email...</h1>
                        <p className="text-muted text-sm">Please hold on while we secure your account.</p>
                    </div>
                )}

                {status === 'success' && (
                    <div className="space-y-6 animate-slide-up">
                        <div className="w-14 h-14 bg-pill-blue-bg border border-brand/25 rounded-card flex items-center justify-center mx-auto">
                            <CheckCircle2 className="w-7 h-7 text-pill-blue-text" aria-hidden="true" />
                        </div>

                        <div>
                            <h1 className="text-2xl font-bold text-ink">Email verified</h1>
                            <p className="text-muted text-sm mt-2">
                                Your email address has been verified. You can now create workspaces and accept team invitations.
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
                        <div className="w-14 h-14 bg-pill-coral-bg border border-coral/25 rounded-card flex items-center justify-center mx-auto">
                            <XCircle className="w-7 h-7 text-coral" aria-hidden="true" />
                        </div>

                        <div>
                            <h1 className="text-2xl font-bold text-ink">Verification failed</h1>
                            <p className="text-muted text-sm mt-2">{errorMessage}</p>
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
                                    className="w-full h-control-md inline-flex items-center justify-center bg-brand hover:bg-brand-dark text-white font-semibold rounded-btn transition-colors"
                                >
                                    Return to Sign in
                                </Link>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </AuthSplitLayout>
    );
};

export default VerifyEmail;
