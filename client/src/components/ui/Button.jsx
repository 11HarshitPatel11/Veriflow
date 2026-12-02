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

    // Heights and paddings aligned to Veriflow reference
    const sizeClasses = {
        sm: 'h-[36px] px-4 text-[13px] font-bold gap-2 rounded-control',
        md: 'h-[40px] px-4 text-body font-bold gap-2 rounded-control',
        lg: 'h-[44px] px-[22px] text-[14px] font-bold gap-2 rounded-control',
    }[size] || 'h-[36px] px-4 text-[13px] font-bold gap-2 rounded-control';

    // Variant color mappings from tokens
    const variantClasses = {
        primary: `
            bg-brand text-white border border-brand
            hover:bg-brand-dark hover:border-brand-dark hover:text-white
        `,
        secondary: `
            bg-transparent text-ink border border-btn-border
            hover:border-brand hover:text-btn-hover-text hover:bg-btn-hover-bg
        `,
        ghost: `
            bg-transparent text-muted border border-transparent
            hover:bg-hover hover:text-ink
        `,
        'hero-inverse': `
            bg-hero-btn-bg text-hero-btn-text border border-hero-btn-bg font-bold
            hover:bg-hero-btn-hover-bg hover:border-hero-btn-hover-bg hover:text-hero-btn-text
        `,
        danger: `
            bg-pill-coral-bg text-pill-coral-text border border-coral/35
            hover:bg-coral/20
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
