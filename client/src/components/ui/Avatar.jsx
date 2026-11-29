import React, { useState } from 'react';
import { getInitials } from './avatarUtils';

/**
 * 4 Illustrated Default Avatars designed from the Veriflow Palette.
 * Pure inline SVGs (< 3KB each), adapting to theme colors.
 */
export function IllustratedAvatar1({ className = '' }) {
    return (
        <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
            <circle cx="20" cy="20" r="20" fill="var(--color-sheet)" />
            <circle cx="20" cy="20" r="19" stroke="var(--color-line)" strokeWidth="1" />
            <rect x="8" y="10" width="24" height="20" rx="10" fill="var(--color-brand)" />
            <rect x="11" y="13" width="18" height="8" rx="4" fill="var(--color-brand-tint)" />
            <circle cx="20" cy="33" r="7" fill="var(--color-hover)" />
        </svg>
    );
}

export function IllustratedAvatar2({ className = '' }) {
    return (
        <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
            <circle cx="20" cy="20" r="20" fill="var(--color-card)" />
            <circle cx="20" cy="20" r="19" stroke="var(--color-line)" strokeWidth="1" />
            <polygon points="20,8 32,28 8,28" fill="var(--color-coral)" fillOpacity="0.85" />
            <circle cx="20" cy="22" r="5" fill="var(--color-ink)" />
        </svg>
    );
}

export function IllustratedAvatar3({ className = '' }) {
    return (
        <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
            <circle cx="20" cy="20" r="20" fill="var(--color-sheet)" />
            <circle cx="20" cy="20" r="19" stroke="var(--color-line)" strokeWidth="1" />
            <circle cx="20" cy="15" r="7" fill="var(--color-brand-dark)" />
            <path d="M9 34C9 28 14 25 20 25C26 25 31 28 31 34" fill="var(--color-brand-tint)" />
        </svg>
    );
}

export function IllustratedAvatar4({ className = '' }) {
    return (
        <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
            <circle cx="20" cy="20" r="20" fill="var(--color-frame)" />
            <circle cx="20" cy="20" r="19" stroke="var(--color-line)" strokeWidth="1" />
            <rect x="12" y="12" width="16" height="16" rx="4" transform="rotate(45 20 20)" fill="var(--color-brand)" />
            <circle cx="20" cy="20" r="4" fill="var(--color-coral-text-dark)" />
        </svg>
    );
}

const ILLUSTRATED_COMPONENTS = [
    IllustratedAvatar1,
    IllustratedAvatar2,
    IllustratedAvatar3,
    IllustratedAvatar4,
];

/**
 * Accessible Avatar component supporting image, initials fallback,
 * and 4 illustrated default avatars.
 *
 * @param {object} props
 * @param {string} [props.src]
 * @param {string} [props.alt]
 * @param {string} [props.name]
 * @param {number} [props.illustratedVariant] - 1, 2, 3, or 4
 * @param {'xs' | 'sm' | 'md' | 'lg' | 'xl'} [props.size='md']
 * @param {string} [props.className]
 */
export function Avatar({
    src,
    alt = '',
    name = '',
    illustratedVariant,
    size = 'md',
    className = '',
}) {
    const [imageError, setImageError] = useState(false);

    const sizeClasses = {
        xs: 'w-6 h-6 text-[10px]',
        sm: 'w-8 h-8 text-eyebrow',
        md: 'w-10 h-10 text-meta font-semibold',
        lg: 'w-12 h-12 text-body font-bold',
        xl: 'w-16 h-16 text-hero font-bold',
    }[size] || 'w-10 h-10 text-meta font-semibold';

    if (src && !imageError) {
        return (
            <img
                src={src}
                alt={alt || name || 'Avatar'}
                onError={() => setImageError(true)}
                className={`rounded-full object-cover shrink-0 border border-line ${sizeClasses} ${className}`}
            />
        );
    }

    if (illustratedVariant && illustratedVariant >= 1 && illustratedVariant <= 4) {
        const Comp = ILLUSTRATED_COMPONENTS[illustratedVariant - 1];
        return <Comp className={`rounded-full shrink-0 ${sizeClasses} ${className}`} />;
    }

    const initials = getInitials(name);

    return (
        <div
            aria-label={name || 'User Avatar'}
            className={`
                rounded-full shrink-0 flex items-center justify-center select-none
                bg-pill-blue-bg text-pill-blue-text border border-brand/20 font-bold
                ${sizeClasses}
                ${className}
            `}
        >
            {initials}
        </div>
    );
}

export default Avatar;
