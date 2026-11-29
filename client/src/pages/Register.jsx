import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-hot-toast';
import { User, Mail, UserPlus, GitBranch, AlertCircle } from 'lucide-react';

import useAuthStore from '../store/authStore';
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
    const { register: registerUser } = useAuthStore();
    const navigate = useNavigate();

    const {
        register,
        handleSubmit,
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
        <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-6 relative overflow-hidden">
            {/* Background ambient lighting */}
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                <div className="absolute top-[-10%] right-[-10%] w-[45%] h-[45%] bg-primary-600/20 rounded-full blur-[130px]" />
                <div className="absolute bottom-[-10%] left-[-10%] w-[45%] h-[45%] bg-indigo-600/20 rounded-full blur-[130px]" />
            </div>

            <div className="w-full max-w-md z-10 space-y-8">
                <div className="text-center">
                    <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 mb-4 group transition-transform hover:scale-105 duration-300 shadow-lg shadow-primary-500/20">
                        <GitBranch className="text-white w-10 h-10" />
                    </div>
                    <h1 className="text-4xl font-bold text-white tracking-tight">Veriflow</h1>
                    <p className="text-slate-400 text-sm mt-1">Join the next-generation workflow platform</p>
                </div>

                <div className="glass-card">
                    <h2 className="text-2xl font-semibold text-white mb-2">Create Account</h2>
                    <p className="text-sm text-slate-400 mb-6">Enter your details to create your individual profile</p>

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
                        <FormField label="Full Name" id="register-name" error={errors.name} required>
                            <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
                                <input
                                    {...register('name')}
                                    id="register-name"
                                    type="text"
                                    autoComplete="name"
                                    placeholder="Sarah Connor"
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                                />
                            </div>
                        </FormField>

                        <FormField label="Work Email" id="register-email" error={errors.email} required>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
                                <input
                                    {...register('email')}
                                    id="register-email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="sarah@skynet.com"
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white outline-none focus:border-primary-500/50 transition-colors"
                                />
                            </div>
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
                            className="w-full mt-4"
                        >
                            Create Account
                        </LoadingButton>
                    </form>

                    <p className="mt-8 text-center text-sm text-slate-400">
                        Already have an account?{' '}
                        <Link
                            to="/login"
                            className="text-primary-400 hover:text-primary-300 font-medium transition-colors"
                        >
                            Sign In
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Register;
