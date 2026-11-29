import React from 'react';

/**
 * Skeleton shimmer loading placeholder component.
 *
 * @param {object} props
 * @param {'row' | 'card' | 'circle' | 'text'} [props.variant='row']
 * @param {string|number} [props.width]
 * @param {string|number} [props.height]
 * @param {string} [props.className]
 */
export function Skeleton({
    variant = 'row',
    width,
    height,
    className = '',
}) {
    const variantClasses = {
        row: 'rounded-row h-10 w-full',
        card: 'rounded-card h-32 w-full',
        circle: 'rounded-full w-10 h-10',
        text: 'rounded-sm h-4 w-3/4',
    }[variant] || 'rounded-row h-10 w-full';

    const customStyle = {
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
    };

    return (
        <div
            style={customStyle}
            aria-hidden="true"
            className={`
                bg-hover/70 animate-pulse shrink-0 select-none
                ${variantClasses}
                ${className}
            `}
        />
    );
}

export default Skeleton;
