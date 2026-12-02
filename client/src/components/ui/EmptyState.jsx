import React from 'react';
import Button from './Button';

/**
 * EmptyState illustration (< 3KB inline SVG adapting to CSS variables)
 */
function EmptyIllustration({ className = '' }) {
    return (
        <svg viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
            <rect x="20" y="20" width="120" height="80" rx="16" fill="var(--color-card)" stroke="var(--color-line)" strokeWidth="1.5" />
            <circle cx="80" cy="50" r="18" fill="var(--color-hover)" />
            <path d="M72 50L77 55L88 44" stroke="var(--color-brand)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="50" y="76" width="60" height="6" rx="3" fill="var(--color-line)" />
            <rect x="65" y="86" width="30" height="4" rx="2" fill="var(--color-hover)" />
        </svg>
    );
}

/**
 * Accessible EmptyState component.
 *
 * @param {object} props
 * @param {string} props.title
 * @param {string} [props.description]
 * @param {string} [props.actionLabel]
 * @param {() => void} [props.onAction]
 * @param {React.ReactNode} [props.customIcon]
 * @param {string} [props.className]
 */
export function EmptyState({
    title,
    description,
    actionLabel,
    onAction,
    customIcon,
    variant = 'default',
    className = '',
}) {
    return (
        <div
            data-empty-variant={variant}
            className={`flex flex-col items-center justify-center text-center p-8 rounded-card border border-line bg-card/40 ${className}`}
        >
            <div className="w-40 h-30 mb-4 flex items-center justify-center">
                {customIcon || <EmptyIllustration className="w-full h-full" />}
            </div>

            <h3 className="text-hero font-bold text-ink">
                {title}
            </h3>

            {description && (
                <p className="text-body text-muted max-w-sm mt-2">
                    {description}
                </p>
            )}

            {actionLabel && onAction && (
                <div className="mt-6">
                    <Button variant="primary" onClick={onAction}>
                        {actionLabel}
                    </Button>
                </div>
            )}
        </div>
    );
}

export default EmptyState;
