import React from 'react';

/**
 * Universal Icon wrapper for Veriflow.
 * Standardizes stroke width (1.75) and sizing across the entire application.
 *
 * @param {object} props
 * @param {import('lucide-react').LucideIcon} props.icon - Lucide icon component
 * @param {number} [props.size=18] - 18px for nav, 15px inside buttons, or custom
 * @param {number} [props.strokeWidth=1.75] - Standardized to 1.75 across the design system
 * @param {string} [props.className] - Additional Tailwind classes
 */
export function Icon({
    icon: IconComponent,
    size = 18,
    strokeWidth = 1.75,
    className = '',
    ...rest
}) {
    if (!IconComponent) return null;

    return (
        <IconComponent
            size={size}
            strokeWidth={strokeWidth}
            className={`shrink-0 ${className}`}
            {...rest}
        />
    );
}

export default Icon;
