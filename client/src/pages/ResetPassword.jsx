import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import { KeyRound, CheckCircle2, GitBranch, AlertCircle, ArrowLeft } from 'lucide-react';

import api from '../services/api';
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
    const navigate = useNavigate();

    useEffect(() => {
        // Strip the token from URL bar to prevent history & referrer leakage
        if (window.location.search || params.token) {
            window.history.replaceState({}, document.title, '/reset-password');
        }
    }, [params.token]);

    const {
        register,
        handleSubmit,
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
        <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary-600/20 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/20 rounded-full blur-[120px]" />
            </div>

            <div className="w-full max-w-md z-10 space-y-8">
                <div className="text-center">
                    <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 mb-4 group transition-transform hover:scale-105 duration-300 shadow-lg shadow-primary-500/20">
                        <GitBranch className="text-white w-10 h-10" />
                    </div>
                    <h1 className="text-4xl font-bold text-white tracking-tight">Veriflow</h1>
                </div>

                <div className="glass-card">
                    {isSuccess ? (
                        <div className="text-center space-y-6 animate-slide-up">
                            <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
                                <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                            </div>

                            <div>
                                <h2 className="text-2xl font-semibold text-white mb-2">Password Reset Complete</h2>
                                <p className="text-slate-400 text-sm">
                                    All your active sessions have been safely logged out. You can now log in with your new password.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => navigate('/login')}
                                className="w-full py-3 px-6 rounded-xl bg-gradient-to-r from-primary-500 to-indigo-600 hover:from-primary-600 hover:to-indigo-700 text-white font-semibold transition-all shadow-lg shadow-primary-500/20"
                            >
                                Sign In Now
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div>
                                <h2 className="text-2xl font-semibold text-white mb-2">Set New Password</h2>
                                <p className="text-sm text-slate-400">
                                    Choose a strong password with at least 10 characters.
                                </p>
                            </div>

                            {serverError && (
                                <div
                                    role="alert"
                                    aria-live="polite"
                                    className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-start gap-3 text-sm animate-slide-up"
                                >
                                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                                    <div>{serverError}</div>
                                </div>
                            )}

                            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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
                                    Update Password
                                </LoadingButton>
                            </form>

                            <div className="text-center pt-2">
                                <Link
                                    to="/login"
                                    className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    Return to Sign In
                                </Link>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ResetPassword;
