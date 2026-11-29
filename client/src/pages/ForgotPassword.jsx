import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, ArrowLeft, CheckCircle2, GitBranch } from 'lucide-react';

import api from '../services/api';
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
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(forgotPasswordSchema),
        defaultValues: {
            email: '',
        },
    });

    const onSubmit = async (values) => {
        try {
            await api.post('/auth/forgot-password', { email: values.email });
        } catch {
            // Server always returns 200 generic response, ignore any transient error
        } finally {
            setSubmitted(true);
        }
    };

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

                <div className="glass-card">
                    {submitted ? (
                        <div className="text-center space-y-6 animate-slide-up">
                            <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
                                <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                            </div>

                            <div>
                                <h2 className="text-2xl font-semibold text-white mb-2">Check your inbox</h2>
                                <p className="text-slate-400 text-sm">
                                    If an account matches that email address, we have sent instructions to reset your password. The link expires in 30 minutes.
                                </p>
                            </div>

                            <Link
                                to="/login"
                                className="inline-flex items-center justify-center gap-2 w-full py-3 px-6 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition-all border border-white/10"
                            >
                                <ArrowLeft className="w-4 h-4" />
                                Return to Sign In
                            </Link>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div>
                                <h2 className="text-2xl font-semibold text-white mb-2">Forgot Password</h2>
                                <p className="text-sm text-slate-400">
                                    Enter your registered email address and we will send you a secure link to reset your password.
                                </p>
                            </div>

                            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
                                <FormField label="Email address" id="forgot-email" error={errors.email} required>
                                    <div className="relative">
                                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
                                        <input
                                            {...register('email')}
                                            id="forgot-email"
                                            type="email"
                                            autoComplete="email"
                                            placeholder="name@company.com"
                                            className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                                        />
                                    </div>
                                </FormField>

                                <LoadingButton
                                    type="submit"
                                    loading={isSubmitting}
                                    loadingText="Sending reset link..."
                                    className="w-full"
                                >
                                    Send Reset Link
                                </LoadingButton>
                            </form>

                            <div className="text-center pt-2">
                                <Link
                                    to="/login"
                                    className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    Back to Sign In
                                </Link>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;
