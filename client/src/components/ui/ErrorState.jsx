import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import Button from './Button';

/**
 * Accessible ErrorState component.
 *
 * @param {object} props
 * @param {string} [props.title='Something went wrong']
 * @param {string} [props.message='An unexpected error occurred. Please try again.']
 * @param {string} [props.retryLabel='Try Again']
 * @param {() => void} [props.onRetry]
 * @param {string} [props.className]
 */
export function ErrorState({
    title = 'Something went wrong',
    message = 'An unexpected error occurred. Please try again.',
    retryLabel = 'Try Again',
    onRetry,
    className = '',
}) {
    return (
        <div
            role="alert"
            className={`flex flex-col items-center justify-center text-center p-8 rounded-card border border-coral/30 bg-card/60 ${className}`}
        >
            <div className="w-12 h-12 rounded-full bg-pill-coral-bg flex items-center justify-center mb-4 text-coral">
                <AlertCircle className="w-6 h-6 stroke-[2]" />
            </div>

            <h3 className="text-hero font-bold text-ink">
                {title}
            </h3>

            <p className="text-body text-muted max-w-sm mt-2">
                {message}
            </p>

            {onRetry && (
                <div className="mt-6">
                    <Button
                        variant="secondary"
                        leftIcon={<RefreshCw className="w-4 h-4" strokeWidth={1.75} />}
                        onClick={onRetry}
                    >
                        {retryLabel}
                    </Button>
                </div>
            )}
        </div>
    );
}

export default ErrorState;
