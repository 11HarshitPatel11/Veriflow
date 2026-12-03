import React from 'react';
import Spinner from './Spinner';

/**
 * @typedef {'primary' | 'secondary' | 'ghost' | 'danger'} IconButtonVariant
 * @typedef {'sm' | 'md' | 'lg'} IconButtonSize
 */

/**
 * Accessible Icon Button component.
 *
 * @param {object} props
 * @param {IconButtonVariant} [props.variant='ghost']
 * @param {IconButtonSize} [props.size='md']
 * @param {boolean} [props.loading=false]
 * @param {boolean} [props.disabled=false]
 * @param {string} props['aria-label'] - Required for accessibility
 * @param {React.ReactNode} props.icon
 * @param {string} [props.className]
 */
export const IconButton = React.forwardRef(function IconButton(
    {
        variant = 'ghost',
        size = 'md',
        loading = false,
        disabled = false,
        icon,
        className = '',
        type = 'button',
        'aria-label': ariaLabel,
        ...rest
    },
    ref
) {
    const isDisabled = disabled || loading;

    const sizeClasses = {
        sm: 'w-control-sm h-control-sm rounded-control',
        md: 'w-control-md h-control-md rounded-control',
        lg: 'w-control-lg h-control-lg rounded-control',
    }[size] || 'w-control-md h-control-md rounded-control';

    const variantClasses = {
        primary: 'bg-brand text-white hover:bg-brand-dark shadow-sm',
        secondary: 'bg-card text-ink border border-line hover:bg-hover hover:border-line/80',
        ghost: 'bg-transparent text-muted hover:bg-hover hover:text-ink',
        danger: 'bg-coral text-[#121826] hover:opacity-90 shadow-sm',
    }[variant] || '';

    return (
        <button
            ref={ref}
            type={type}
            disabled={isDisabled}
            aria-disabled={isDisabled}
            aria-busy={loading}
            aria-label={ariaLabel}
            className={`
                relative inline-flex items-center justify-center select-none shrink-0
                transition-all duration-hover ease-veriflow
                focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-frame
                ${isDisabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : 'active:scale-97 cursor-pointer'}
                ${sizeClasses}
                ${variantClasses}
                ${className}
            `}
            {...rest}
        >
            {loading ? <Spinner size={size === 'sm' ? 14 : 16} /> : icon}
        </button>
    );
});

export default IconButton;
