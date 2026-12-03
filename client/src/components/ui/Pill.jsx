import React from 'react';

/**
 * @typedef {'approval' | 'blocked' | 'neutral'} PillVariant
 */

/**
 * Accessible Pill / Badge component strictly styled with Veriflow token tints.
 *
 * @param {object} props
 * @param {PillVariant} [props.variant='neutral']
 * @param {React.ReactNode} [props.icon]
 * @param {React.ReactNode} props.children
 * @param {string} [props.className]
 */
export function Pill({
    variant = 'neutral',
    icon,
    children,
    className = '',
}) {
    const variantClasses = {
        approval: 'bg-pill-blue-bg text-pill-blue-text',
        blocked: 'bg-pill-coral-bg text-pill-coral-text',
        neutral: 'bg-pill-neutral-bg text-pill-neutral-text',
    }[variant] || 'bg-pill-neutral-bg text-pill-neutral-text';

    return (
        <span
            className={`
                inline-flex items-center justify-center gap-1.5 px-2 py-[3px] rounded-pill
                text-[11px] font-bold uppercase tracking-[0.06em] leading-[1.45] select-none shrink-0
                ${variantClasses}
                ${className}
            `}
        >
            {icon && <span className="inline-flex shrink-0">{icon}</span>}
            <span>{children}</span>
        </span>
    );
}

export const Badge = Pill;
export default Pill;
