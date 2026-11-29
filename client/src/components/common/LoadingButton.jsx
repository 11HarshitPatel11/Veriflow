import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs) {
    return twMerge(clsx(inputs));
}

export const LoadingButton = ({
    children,
    loading = false,
    loadingText,
    icon: Icon,
    type = 'button',
    variant = 'primary',
    disabled = false,
    className = '',
    ...props
}) => {
    const baseStyles = 'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-300 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed select-none';

    const variants = {
        primary: 'bg-gradient-to-r from-primary-500 to-brand hover:from-primary-600 hover:to-brand-dark text-white shadow-lg shadow-primary-500/20 py-3 px-6',
        secondary: 'bg-card hover:bg-hover text-ink border border-white/10 py-3 px-6',
        danger: 'bg-coral hover:bg-coral text-white shadow-lg shadow-coral/20 py-3 px-6',
        ghost: 'text-muted hover:text-white hover:bg-white/5 py-2 px-4',
    };

    return (
        <button
            type={type}
            disabled={disabled || loading}
            aria-busy={loading}
            className={cn(baseStyles, variants[variant], className)}
            {...props}
        >
            {loading ? (
                <>
                    <div
                        className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"
                        aria-hidden="true"
                    />
                    <span>{loadingText || children}</span>
                </>
            ) : (
                <>
                    {Icon && <Icon className="w-5 h-5" aria-hidden="true" />}
                    <span>{children}</span>
                </>
            )}
        </button>
    );
};

export default LoadingButton;
