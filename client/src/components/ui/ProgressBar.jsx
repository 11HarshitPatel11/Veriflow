import React from 'react';

/**
 * ProgressBar component with smooth grow animation.
 *
 * @param {object} props
 * @param {number} props.value - 0 to 100
 * @param {'brand' | 'coral'} [props.variant='brand']
 * @param {string} [props.label]
 * @param {string} [props.className]
 */
export function ProgressBar({
    value = 0,
    variant = 'brand',
    label,
    className = '',
}) {
    const clamped = Math.min(100, Math.max(0, value));

    const colorClasses = {
        brand: 'bg-brand',
        coral: 'bg-coral',
    }[variant] || 'bg-brand';

    return (
        <div className={`w-full flex flex-col gap-1.5 ${className}`}>
            {label && (
                <div className="flex justify-between items-center text-meta text-muted">
                    <span>{label}</span>
                    <span className="font-semibold text-ink">{Math.round(clamped)}%</span>
                </div>
            )}
            <div
                role="progressbar"
                aria-valuenow={clamped}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full h-2 rounded-[4px] bg-track overflow-hidden"
            >
                <div
                    style={{ width: `${clamped}%` }}
                    className={`h-2 rounded-[4px] vf-grow ${colorClasses}`}
                />
            </div>
        </div>
    );
}

export default ProgressBar;
