import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import { Mail, LogIn, GitBranch, AlertCircle } from 'lucide-react';

import useAuthStore from '../store/authStore';
import FormField from '../components/common/FormField';
import PasswordInput from '../components/common/PasswordInput';
import LoadingButton from '../components/common/LoadingButton';

const loginSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address'),
    password: z.string().min(1, 'Password is required'),
});

export const Login = () => {
    const [serverError, setServerError] = useState('');
    const { login } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            email: '',
            password: '',
        },
    });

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
        <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-6 relative overflow-hidden">
            {/* Ambient background glows */}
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
                    <p className="text-slate-400 text-sm mt-1">Enterprise Workflow & Security Platform</p>
                </div>

                <div className="glass-card">
                    <h2 className="text-2xl font-semibold text-white mb-2">Sign In</h2>
                    <p className="text-sm text-slate-400 mb-6">Enter your credentials to access your account</p>

                    {serverError && (
                        <div
                            role="alert"
                            aria-live="polite"
                            className="p-4 mb-6 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-start gap-3 text-sm animate-slide-up"
                        >
                            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                            <div>{serverError}</div>
                        </div>
                    )}

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                        <FormField label="Email address" id="login-email" error={errors.email} required>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
                                <input
                                    {...register('email')}
                                    id="login-email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="name@company.com"
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                                />
                            </div>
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
                                className="text-sm font-medium text-primary-400 hover:text-primary-300 transition-colors"
                            >
                                Forgot password?
                            </Link>
                        </div>

                        <LoadingButton
                            type="submit"
                            loading={isSubmitting}
                            loadingText="Signing in..."
                            icon={LogIn}
                            className="w-full mt-2"
                        >
                            Sign In
                        </LoadingButton>
                    </form>

                    <p className="mt-8 text-center text-sm text-slate-400">
                        Don&apos;t have an account?{' '}
                        <Link
                            to="/register"
                            className="text-primary-400 hover:text-primary-300 font-medium transition-colors"
                        >
                            Create one
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Login;
