import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import { User, Mail, UserPlus, AlertCircle } from 'lucide-react';

import useAuthStore from '../store/authStore';
import AuthSplitLayout from '../components/auth/AuthSplitLayout';
import FormField from '../components/common/FormField';
import PasswordInput from '../components/common/PasswordInput';
import LoadingButton from '../components/common/LoadingButton';

const registerSchema = z
    .object({
        name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60, 'Name cannot exceed 60 characters'),
        email: z.string().trim().email('Please enter a valid email address'),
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

export const Register = () => {
    const [serverError, setServerError] = useState('');
    const errorBannerRef = useRef(null);
    const { register: registerUser } = useAuthStore();
    const navigate = useNavigate();

    const {
        register,
        handleSubmit,
        setFocus,
        control,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(registerSchema),
        defaultValues: {
            name: '',
            email: '',
            password: '',
            confirmPassword: '',
        },
    });

    const passwordValue = useWatch({ control, name: 'password' });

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
            await registerUser(values.name, values.email, values.password);
            toast.success('Account created! Please check your email to verify your address.');
            navigate('/check-your-email');
        } catch (error) {
            const message =
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Registration failed. Please try again.';
            setServerError(message);
        }
    };

    return (
        <AuthSplitLayout
            tagline="Start verified work in minutes."
            subtitle="Set up your Veriflow account to lead multi-level approvals, resolve incidents, and keep complete team visibility."
        >
            <div className="bg-card border border-line rounded-card p-6 sm:p-8 shadow-sm">
                <div className="mb-6">
                    <h1 className="text-2xl font-bold text-ink tracking-tight">Create account</h1>
                    <p className="text-sm text-muted mt-1">
                        Enter your details to create your Veriflow profile.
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
                    <FormField label="Full Name" id="register-name" error={errors.name} required>
                        {({ id: fieldId, 'aria-invalid': ariaInvalid, 'aria-describedby': ariaDescribedBy }) => (
                            <div className="relative">
                                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" aria-hidden="true" />
                                <input
                                    {...register('name')}
                                    id={fieldId}
                                    type="text"
                                    autoComplete="name"
                                    aria-invalid={ariaInvalid}
                                    aria-describedby={ariaDescribedBy}
                                    placeholder="Sarah Connor"
                                    className="w-full h-control-md bg-card border border-line rounded-row pl-10 pr-4 text-body text-ink placeholder:text-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 transition-all"
                                />
                            </div>
                        )}
                    </FormField>

                    <FormField label="Work Email" id="register-email" error={errors.email} required>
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
                                    placeholder="sarah@company.com"
                                    className="w-full h-control-md bg-card border border-line rounded-row pl-10 pr-4 text-body text-ink placeholder:text-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 transition-all"
                                />
                            </div>
                        )}
                    </FormField>

                    <FormField
                        label="Password"
                        id="register-password"
                        error={errors.password}
                        description="Must be at least 10 characters long"
                        required
                    >
                        <PasswordInput
                            {...register('password')}
                            id="register-password"
                            value={passwordValue}
                            showStrength={true}
                            autoComplete="new-password"
                            placeholder="Min 10 characters"
                        />
                    </FormField>

                    <FormField
                        label="Confirm Password"
                        id="register-confirm-password"
                        error={errors.confirmPassword}
                        required
                    >
                        <PasswordInput
                            {...register('confirmPassword')}
                            id="register-confirm-password"
                            autoComplete="new-password"
                            placeholder="Re-enter password"
                        />
                    </FormField>

                    <LoadingButton
                        type="submit"
                        loading={isSubmitting}
                        loadingText="Creating account..."
                        icon={UserPlus}
                        className="w-full mt-2"
                    >
                        Create account
                    </LoadingButton>
                </form>

                <p className="mt-6 pt-5 border-t border-line text-center text-sm text-muted">
                    Already have an account?{' '}
                    <Link
                        to="/login"
                        className="text-pill-blue-text font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
                    >
                        Sign in
                    </Link>
                </p>
            </div>
        </AuthSplitLayout>
    );
};

export default Register;
