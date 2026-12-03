import React, { useState, forwardRef } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs) {
    return twMerge(clsx(inputs));
}

function calculatePasswordStrength(password = '') {
    if (!password) {
        return { score: 0, label: '', color: 'bg-hover', text: 'text-muted' };
    }

    let score = 0;
    if (password.length >= 10) score += 1;
    if (password.length >= 14) score += 1;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
    if (/\d/.test(password)) score += 1;
    if (/[^a-zA-Z0-9]/.test(password)) score += 1;

    if (password.length < 10) {
        return { score: 1, label: 'Weak (min 10 chars)', color: 'bg-coral', text: 'text-coral' };
    }

    if (score <= 2) {
        return { score: 2, label: 'Fair', color: 'bg-muted', text: 'text-muted' };
    }
    if (score === 3 || score === 4) {
        return { score: 3, label: 'Good', color: 'bg-brand-tint', text: 'text-pill-blue-text' };
    }
    return { score: 4, label: 'Strong', color: 'bg-brand', text: 'text-pill-blue-text' };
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
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
                <input
                    ref={ref}
                    id={id}
                    type={showPassword ? 'text' : 'password'}
                    value={value}
                    placeholder={placeholder}
                    className={cn(
                        'w-full h-control-md bg-card border border-line rounded-row pl-10 pr-10 text-body text-ink placeholder:text-muted outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 transition-all',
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
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand p-1.5 rounded-lg transition-colors"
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
                                    strength.score >= step ? strength.color : 'bg-hover'
                                )}
                            />
                        ))}
                    </div>
                    <div className="flex justify-between items-center text-xs text-muted">
                        <span>Password strength</span>
                        <span className={cn('font-semibold', strength.text)}>
                            {strength.label}
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
});

export default PasswordInput;
