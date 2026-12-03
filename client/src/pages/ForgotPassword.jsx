import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';

import api from '../services/api';
import AuthSplitLayout from '../components/auth/AuthSplitLayout';
import FormField from '../components/common/FormField';
import LoadingButton from '../components/common/LoadingButton';

const forgotPasswordSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address'),
});

export const ForgotPassword = () => {
    const [submitted, setSubmitted] = useState(false);

    const {
        register,
        handleSubmit,
        setFocus,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(forgotPasswordSchema),
        defaultValues: {
            email: '',
        },
    });

    const onInvalid = (fieldErrors) => {
        const firstKey = Object.keys(fieldErrors)[0];
        if (firstKey) setFocus(firstKey);
    };

    const onSubmit = async (values) => {
        try {
            await api.post('/auth/forgot-password', { email: values.email });
        } catch {
            // Server always returns generic success response
        } finally {
            setSubmitted(true);
        }
    };

    return (
        <AuthSplitLayout>
            <div className="bg-card border border-line rounded-card p-6 sm:p-8 shadow-sm">
                {submitted ? (
                    <div className="text-center space-y-5 animate-slide-up" role="status" aria-live="polite">
                        <div className="w-14 h-14 bg-pill-blue-bg border border-brand/25 rounded-card flex items-center justify-center mx-auto">
                            <CheckCircle2 className="w-7 h-7 text-pill-blue-text" aria-hidden="true" />
                        </div>

                        <div>
                            <h1 className="text-2xl font-bold text-ink mb-2">Check your inbox</h1>
                            <p className="text-muted text-sm">
                                If an account matches that email address, we have sent instructions to reset your password. The link expires in 30 minutes.
                            </p>
                        </div>

                        <Link
                            to="/login"
                            className="inline-flex items-center justify-center gap-2 w-full h-control-md px-5 rounded-btn bg-hover hover:bg-card text-ink font-semibold text-body transition-colors border border-line"
                        >
                            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                            Return to Sign in
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-5">
                        <div>
                            <h1 className="text-2xl font-bold text-ink">Forgot password</h1>
                            <p className="text-sm text-muted mt-1">
                                Enter your registered email address and we will send you a secure reset link.
                            </p>
                        </div>

                        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4" noValidate>
                            <FormField label="Email address" id="forgot-email" error={errors.email} required>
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

                            <LoadingButton
                                type="submit"
                                loading={isSubmitting}
                                loadingText="Sending reset link..."
                                className="w-full"
                            >
                                Send reset link
                            </LoadingButton>
                        </form>

                        <div className="text-center pt-2 border-t border-line">
                            <Link
                                to="/login"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink transition-colors pt-2"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                                Back to Sign in
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </AuthSplitLayout>
    );
};

export default ForgotPassword;
