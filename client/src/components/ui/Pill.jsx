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
        approval: 'bg-[var(--pill-blue-bg)] text-[var(--pill-blue-text)] border border-brand/20',
        blocked: 'bg-[var(--pill-coral-bg)] text-[var(--pill-coral-text)] border border-coral/20',
        neutral: 'bg-[var(--pill-neutral-bg)] text-[var(--pill-neutral-text)] border border-line',
    }[variant] || 'bg-[var(--pill-neutral-bg)] text-[var(--pill-neutral-text)] border border-line';

    return (
        <span
            className={`
                inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm
                text-eyebrow font-bold uppercase tracking-[0.12em] select-none shrink-0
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
