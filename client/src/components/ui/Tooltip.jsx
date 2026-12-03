import React, { useState } from 'react';

/**
 * Accessible Tooltip component.
 *
 * @param {object} props
 * @param {string|React.ReactNode} props.content
 * @param {'top' | 'bottom' | 'left' | 'right'} [props.position='top']
 * @param {React.ReactNode} props.children
 * @param {string} [props.className]
 */
export function Tooltip({
    content,
    position = 'top',
    children,
    className = '',
}) {
    const [isVisible, setIsVisible] = useState(false);
    const tooltipId = React.useId();

    const positionClasses = {
        top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
        bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
        left: 'right-full top-1/2 -translate-y-1/2 mr-2',
        right: 'left-full top-1/2 -translate-y-1/2 ml-2',
    }[position] || 'bottom-full left-1/2 -translate-x-1/2 mb-2';

    if (!content) return children;

    return (
        <div
            className={`relative inline-flex items-center ${className}`}
            onMouseEnter={() => setIsVisible(true)}
            onMouseLeave={() => setIsVisible(false)}
            onFocus={() => setIsVisible(true)}
            onBlur={() => setIsVisible(false)}
        >
            {React.isValidElement(children)
                ? React.cloneElement(children, {
                    'aria-describedby': isVisible ? tooltipId : undefined,
                })
                : children
            }

            {isVisible && (
                <div
                    id={tooltipId}
                    role="tooltip"
                    className={`
                        absolute z-50 px-2.5 py-1 text-meta rounded-sm select-none whitespace-nowrap pointer-events-none
                        bg-frame text-ink border border-line shadow-xl
                        transition-opacity duration-hover ease-veriflow
                        ${positionClasses}
                    `}
                >
                    {content}
                </div>
            )}
        </div>
    );
}

export default Tooltip;
