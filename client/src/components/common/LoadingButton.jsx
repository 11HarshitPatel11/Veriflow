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
    const baseStyles =
        'inline-flex items-center justify-center gap-2 font-semibold text-body rounded-btn transition-all duration-hover ease-veriflow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-sheet disabled:opacity-50 disabled:cursor-not-allowed select-none h-control-md px-5';

    const variants = {
        primary: 'bg-brand hover:bg-brand-dark text-white',
        secondary: 'bg-card hover:bg-hover text-ink border border-line',
        danger: 'bg-coral hover:bg-coral/90 text-[#121826]',
        ghost: 'text-muted hover:text-ink hover:bg-hover',
    };

    return (
        <button
            type={type}
            disabled={disabled || loading}
            aria-busy={loading}
            className={cn(baseStyles, variants[variant] || variants.primary, className)}
            {...props}
        >
            {loading ? (
                <>
                    <div
                        className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin"
                        aria-hidden="true"
                    />
                    <span>{loadingText || children}</span>
                </>
            ) : (
                <>
                    {Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
                    <span>{children}</span>
                </>
            )}
        </button>
    );
};

export default LoadingButton;
