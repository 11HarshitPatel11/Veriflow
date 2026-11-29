import React from 'react';
import Spinner from './Spinner';

/**
 * @typedef {'primary' | 'secondary' | 'ghost' | 'hero-inverse' | 'danger'} ButtonVariant
 * @typedef {'sm' | 'md' | 'lg'} ButtonSize
 */

/**
 * Accessible button component supporting all Veriflow design tokens and interactive states.
 *
 * @param {object} props
 * @param {ButtonVariant} [props.variant='primary']
 * @param {ButtonSize} [props.size='md']
 * @param {boolean} [props.loading=false]
 * @param {boolean} [props.disabled=false]
 * @param {boolean} [props.error=false]
 * @param {React.ReactNode} [props.leftIcon]
 * @param {React.ReactNode} [props.rightIcon]
 * @param {React.ReactNode} props.children
 * @param {string} [props.className]
 * @param {React.ButtonHTMLAttributes<HTMLButtonElement>} [props.rest]
 */
export const Button = React.forwardRef(function Button(
    {
        variant = 'primary',
        size = 'md',
        loading = false,
        disabled = false,
        error = false,
        leftIcon,
        rightIcon,
        children,
        className = '',
        type = 'button',
        ...rest
    },
    ref
) {
    const isDisabled = disabled || loading;

    // Heights and paddings aligned to strict 8px grid
    const sizeClasses = {
        sm: 'h-control-sm px-3 text-meta gap-1.5 rounded-control',
        md: 'h-control-md px-4 text-body font-medium gap-2 rounded-control',
        lg: 'h-control-lg px-5 text-body font-semibold gap-2.5 rounded-control',
    }[size] || 'h-control-md px-4 text-body font-medium gap-2 rounded-control';

    // Variant color mappings from tokens
    const variantClasses = {
        primary: `
            bg-brand text-white border border-transparent
            hover:bg-brand-dark shadow-sm
            active:bg-brand-dark
        `,
        secondary: `
            bg-card text-ink border border-line
            hover:bg-hover hover:border-line/80
            active:bg-hover
        `,
        ghost: `
            bg-transparent text-muted border border-transparent
            hover:bg-hover hover:text-ink
            active:bg-hover
        `,
        'hero-inverse': `
            bg-white text-frame border border-transparent font-bold
            hover:bg-slate-100 shadow-sm
            active:bg-slate-200
        `,
        danger: `
            bg-coral text-white border border-transparent
            hover:opacity-90 shadow-sm
            active:opacity-100
        `,
    }[variant] || '';

    const errorClass = error ? 'ring-2 ring-coral border-coral' : '';

    return (
        <button
            ref={ref}
            type={type}
            disabled={isDisabled}
            aria-disabled={isDisabled}
            aria-busy={loading}
            className={`
                relative inline-flex items-center justify-center select-none
                transition-all duration-hover ease-veriflow
                focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-frame
                ${isDisabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : 'active:scale-97 cursor-pointer'}
                ${sizeClasses}
                ${variantClasses}
                ${errorClass}
                ${className}
            `}
            {...rest}
        >
            {loading ? (
                <>
                    <Spinner size={size === 'sm' ? 14 : 16} className="text-current" />
                    <span>{children}</span>
                </>
            ) : (
                <>
                    {leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>}
                    <span>{children}</span>
                    {rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
                </>
            )}
        </button>
    );
});

export default Button;
