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
        primary: 'bg-gradient-to-r from-primary-500 to-indigo-600 hover:from-primary-600 hover:to-indigo-700 text-white shadow-lg shadow-primary-500/20 py-3 px-6',
        secondary: 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 py-3 px-6',
        danger: 'bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/20 py-3 px-6',
        ghost: 'text-slate-400 hover:text-white hover:bg-white/5 py-2 px-4',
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
