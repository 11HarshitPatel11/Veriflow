import React, { useState, forwardRef } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs) {
    return twMerge(clsx(inputs));
}

function calculatePasswordStrength(password = '') {
    if (!password) {
        return { score: 0, label: '', color: 'bg-slate-700' };
    }

    let score = 0;
    if (password.length >= 10) score += 1;
    if (password.length >= 14) score += 1;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
    if (/\d/.test(password)) score += 1;
    if (/[^a-zA-Z0-9]/.test(password)) score += 1;

    // Normalize to 1-4
    if (password.length < 10) {
        return { score: 1, label: 'Weak (min 10 chars)', color: 'bg-red-500' };
    }

    if (score <= 2) {
        return { score: 2, label: 'Fair', color: 'bg-amber-500' };
    }
    if (score === 3 || score === 4) {
        return { score: 3, label: 'Good', color: 'bg-blue-500' };
    }
    return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}

export const PasswordInput = forwardRef(function PasswordInput(
    {
        className = '',
        showStrength = false,
        value,
        id,
        placeholder = '••••••••••••',
        ...props
    },
    ref
) {
    const [showPassword, setShowPassword] = useState(false);
    const strength = showStrength ? calculatePasswordStrength(value || '') : null;

    return (
        <div className="w-full space-y-2">
            <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
                <input
                    ref={ref}
                    id={id}
                    type={showPassword ? 'text' : 'password'}
                    value={value}
                    placeholder={placeholder}
                    className={cn(
                        'w-full bg-slate-900 border border-white/10 rounded-xl py-3 pl-11 pr-11 text-white outline-none focus:border-primary-500/50 transition-colors',
                        className
                    )}
                    {...props}
                />
                <button
                    type="button"
                    tabIndex={0}
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 focus:outline-none p-1 rounded-lg"
                >
                    {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                    ) : (
                        <Eye className="w-4 h-4" />
                    )}
                </button>
            </div>

            {showStrength && value && (
                <div className="space-y-1.5 animate-slide-up pt-1">
                    <div className="flex gap-1.5 h-1.5 w-full">
                        {[1, 2, 3, 4].map((step) => (
                            <div
                                key={step}
                                className={cn(
                                    'h-full flex-1 rounded-full transition-colors duration-300',
                                    strength.score >= step
                                        ? strength.color
                                        : 'bg-slate-800'
                                )}
                            />
                        ))}
                    </div>
                    <div className="flex justify-between items-center text-xs text-slate-400">
                        <span>Password strength:</span>
                        <span
                            className={cn(
                                'font-medium',
                                strength.score === 1 && 'text-red-400',
                                strength.score === 2 && 'text-amber-400',
                                strength.score === 3 && 'text-blue-400',
                                strength.score === 4 && 'text-emerald-400'
                            )}
                        >
                            {strength.label}
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
});

export default PasswordInput;
