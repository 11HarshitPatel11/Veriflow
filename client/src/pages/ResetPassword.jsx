import React, { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import { KeyRound, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';

import api from '../services/api';
import AuthSplitLayout from '../components/auth/AuthSplitLayout';
import FormField from '../components/common/FormField';
import PasswordInput from '../components/common/PasswordInput';
import LoadingButton from '../components/common/LoadingButton';

const resetPasswordSchema = z
    .object({
        password: z
            .string()
            .min(10, 'Password must be at least 10 characters')
            .max(128, 'Password cannot exceed 128 characters'),
        confirmPassword: z.string().min(1, 'Please confirm your password'),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: 'Passwords do not match',
        path: ['confirmPassword'],
    });

export const ResetPassword = () => {
    const params = useParams();
    const [searchParams] = useSearchParams();
    const [token] = useState(() => params.token || searchParams.get('token') || '');

    const [serverError, setServerError] = useState('');
    const [isSuccess, setIsSuccess] = useState(false);
    const errorBannerRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        if (window.location.search || params.token) {
            window.history.replaceState({}, document.title, '/reset-password');
        }
    }, [params.token]);

    useEffect(() => {
        if (serverError && errorBannerRef.current) {
            errorBannerRef.current.focus();
        }
    }, [serverError]);

    const {
        register,
        handleSubmit,
        setFocus,
        control,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(resetPasswordSchema),
        defaultValues: {
            password: '',
            confirmPassword: '',
        },
    });

    const passwordValue = useWatch({ control, name: 'password' });

    const onInvalid = (fieldErrors) => {
        const firstKey = Object.keys(fieldErrors)[0];
        if (firstKey) setFocus(firstKey);
    };

    const onSubmit = async (values) => {
        setServerError('');
        if (!token) {
            setServerError('Password reset token is missing or has expired. Please request a new link.');
            return;
        }

        try {
            await api.post(`/auth/reset-password/${token}`, {
                password: values.password,
            });
            setIsSuccess(true);
            toast.success('Password successfully reset! Please sign in with your new password.');
        } catch (error) {
            const message =
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Reset link is invalid or has expired. Please request a new one.';
            setServerError(message);
        }
    };

    return (
        <AuthSplitLayout>
            <div className="bg-card border border-line rounded-card p-6 sm:p-8 shadow-sm">
                {isSuccess ? (
                    <div className="text-center space-y-5 animate-slide-up" role="status" aria-live="polite">
                        <div className="w-14 h-14 bg-pill-blue-bg border border-brand/25 rounded-card flex items-center justify-center mx-auto">
                            <CheckCircle2 className="w-7 h-7 text-pill-blue-text" aria-hidden="true" />
                        </div>

                        <div>
                            <h1 className="text-2xl font-bold text-ink mb-2">Password reset complete</h1>
                            <p className="text-muted text-sm">
                                All your active sessions have been safely logged out. You can now sign in with your new password.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => navigate('/login')}
                            className="w-full h-control-md px-5 rounded-btn bg-brand hover:bg-brand-dark text-white font-semibold transition-colors"
                        >
                            Sign in now
                        </button>
                    </div>
                ) : (
                    <div className="space-y-5">
                        <div>
                            <h1 className="text-2xl font-bold text-ink">Set new password</h1>
                            <p className="text-sm text-muted mt-1">
                                Choose a strong password with at least 10 characters.
                            </p>
                        </div>

                        {serverError && (
                            <div
                                ref={errorBannerRef}
                                tabIndex={-1}
                                role="alert"
                                aria-live="polite"
                                className="p-3.5 rounded-row bg-pill-coral-bg border border-coral/30 text-pill-coral-text flex items-start gap-2.5 text-sm outline-none"
                            >
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-coral" aria-hidden="true" />
                                <div>{serverError}</div>
                            </div>
                        )}

                        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4" noValidate>
                            <FormField
                                label="New Password"
                                id="reset-password"
                                error={errors.password}
                                required
                            >
                                <PasswordInput
                                    {...register('password')}
                                    id="reset-password"
                                    value={passwordValue}
                                    showStrength={true}
                                    autoComplete="new-password"
                                    placeholder="Min 10 characters"
                                />
                            </FormField>

                            <FormField
                                label="Confirm New Password"
                                id="reset-confirm-password"
                                error={errors.confirmPassword}
                                required
                            >
                                <PasswordInput
                                    {...register('confirmPassword')}
                                    id="reset-confirm-password"
                                    autoComplete="new-password"
                                    placeholder="Re-enter password"
                                />
                            </FormField>

                            <LoadingButton
                                type="submit"
                                loading={isSubmitting}
                                loadingText="Updating password..."
                                icon={KeyRound}
                                className="w-full mt-2"
                            >
                                Update password
                            </LoadingButton>
                        </form>

                        <div className="text-center pt-2 border-t border-line">
                            <Link
                                to="/login"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink transition-colors pt-2"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                                Return to Sign in
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </AuthSplitLayout>
    );
};

export default ResetPassword;
