import React from 'react';
import Button from './Button';
import { EmptyIllustrationByVariant } from '../illustrations/EmptyIllustrations';

/**
 * Accessible EmptyState component.
 *
 * @param {object} props
 * @param {string} props.title
 * @param {string} [props.description]
 * @param {string} [props.actionLabel]
 * @param {() => void} [props.onAction]
 * @param {React.ReactNode} [props.customIcon]
 * @param {'approvals' | 'messages' | 'events' | 'results' | '403' | '404' | 'default'} [props.variant='default']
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
                {customIcon || <EmptyIllustrationByVariant variant={variant} className="w-full h-full" />}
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
