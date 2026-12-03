import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import { Mail, LogIn, AlertCircle } from 'lucide-react';

import useAuthStore from '../store/authStore';
import AuthSplitLayout from '../components/auth/AuthSplitLayout';
import FormField from '../components/common/FormField';
import PasswordInput from '../components/common/PasswordInput';
import LoadingButton from '../components/common/LoadingButton';

const loginSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address'),
    password: z.string().min(1, 'Password is required'),
});

export const Login = () => {
    const [serverError, setServerError] = useState('');
    const errorBannerRef = useRef(null);
    const { login } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();

    const {
        register,
        handleSubmit,
        setFocus,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            email: '',
            password: '',
        },
    });

    useEffect(() => {
        if (serverError && errorBannerRef.current) {
            errorBannerRef.current.focus();
        }
    }, [serverError]);

    const onInvalid = (fieldErrors) => {
        const firstKey = Object.keys(fieldErrors)[0];
        if (firstKey) setFocus(firstKey);
    };

    const onSubmit = async (values) => {
        setServerError('');
        try {
            const data = await login(values.email, values.password);
            toast.success('Welcome back!');

            const pendingInviteToken = localStorage.getItem('pendingInviteToken');
            if (pendingInviteToken) {
                navigate(`/join?token=${pendingInviteToken}`);
                return;
            }

            const userData = data.user || data;
            if (userData && !userData.emailVerifiedAt) {
                navigate('/check-your-email');
                return;
            }

            if (!userData?.organizations || userData.organizations.length === 0) {
                navigate('/onboarding');
                return;
            }

            const from = location.state?.from?.pathname || '/';
            navigate(from, { replace: true });
        } catch (error) {
            const message =
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Invalid email or password. Please try again.';
            setServerError(message);
        }
    };

    return (
        <AuthSplitLayout>
            <div className="bg-card border border-line rounded-card p-6 sm:p-8 shadow-sm">
                <div className="mb-6">
                    <h1 className="text-2xl font-bold text-ink tracking-tight">Sign in</h1>
                    <p className="text-sm text-muted mt-1">
                        Enter your credentials to access your Veriflow workspace.
                    </p>
                </div>

                {serverError && (
                    <div
                        ref={errorBannerRef}
                        tabIndex={-1}
                        role="alert"
                        aria-live="polite"
                        className="p-3.5 mb-5 rounded-row bg-pill-coral-bg border border-coral/30 text-pill-coral-text flex items-start gap-2.5 text-sm outline-none"
                    >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-coral" aria-hidden="true" />
                        <div>{serverError}</div>
                    </div>
                )}

                <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4" noValidate>
                    <FormField label="Email address" id="login-email" error={errors.email} required>
                        {({ id: fieldId, 'aria-invalid': ariaInvalid, 'aria-describedby': ariaDescribedBy }) => (
                            <div className="relative">
                                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" aria-hidden="true" />
                                <input
                                    {...register('email')}
                                    id={fieldId}
                                    type="email"
                                    autoComplete="email"
                                    aria-invalid={ariaInvalid}
                                    aria-describedby={ariaDescribedBy}
                                    placeholder="name@company.com"
                                    className="w-full h-control-md bg-card border border-line rounded-row pl-10 pr-4 text-body text-ink placeholder:text-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 transition-all"
                                />
                            </div>
                        )}
                    </FormField>

                    <FormField label="Password" id="login-password" error={errors.password} required>
                        <PasswordInput
                            {...register('password')}
                            id="login-password"
                            autoComplete="current-password"
                            placeholder="••••••••••••"
                        />
                    </FormField>

                    <div className="flex items-center justify-end">
                        <Link
                            to="/forgot-password"
                            className="text-xs font-semibold text-pill-blue-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
                        >
                            Forgot password?
                        </Link>
                    </div>

                    <LoadingButton
                        type="submit"
                        loading={isSubmitting}
                        loadingText="Signing in..."
                        icon={LogIn}
                        className="w-full"
                    >
                        Sign in
                    </LoadingButton>
                </form>

                <p className="mt-6 pt-5 border-t border-line text-center text-sm text-muted">
                    Don&apos;t have an account?{' '}
                    <Link
                        to="/register"
                        className="text-pill-blue-text font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
                    >
                        Create one
                    </Link>
                </p>
            </div>
        </AuthSplitLayout>
    );
};

export default Login;
