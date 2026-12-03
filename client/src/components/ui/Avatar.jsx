import React, { useState, useId } from 'react';
import { getInitials, getDeterministicAvatarVariant } from './avatarUtils';

/**
 * 4 Illustrated Default Avatars ported directly from docs/design/veriflow-overview-reference.html.
 * Uses unique clipPath IDs per instance so multiple SVGs on a page never conflict.
 */
export function IllustratedAvatar1({ className = '', width = 40, height = 40, ...rest }) {
    const uid = useId();
    const clipId = `av1-clip-${uid}`;
    return (
        <svg width={width} height={height} viewBox="0 0 40 40" className={className} {...rest}>
            <defs>
                <clipPath id={clipId}>
                    <circle cx="20" cy="20" r="20" />
                </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
                <rect width="40" height="40" fill="#2A66FF" />
                <path d="M11.500 17c-1-8 3-12 8.500-12s9.500 4 8.500 12l1.500 10c-3 2.500-6.500 3-10 3S13 29.500 10 27z" fill="#1B1F2A" />
                <path d="M4 41c0-8 6.500-12.500 16-12.500S36 33 36 41z" fill="#121826" />
                <rect x="17" y="23" width="6" height="7" rx="2" fill="#F1C7A5" />
                <path d="M16.200 28.800 20 33.500l3.800-4.700z" fill="#F1C7A5" />
                <path d="M16.200 28.800 20 33.500 14.500 31zM23.800 28.800 20 33.500l5.500-2.500z" fill="#fff" />
                <circle cx="12.9" cy="18" r="1.5" fill="#F1C7A5" />
                <circle cx="27.1" cy="18" r="1.5" fill="#F1C7A5" />
                <ellipse cx="20" cy="17.500" rx="7" ry="8" fill="#F1C7A5" />
                <path d="M13 15.500c1-5 5-8 8.500-7 3 .9 5 3.200 5.500 7-3-2.500-7-3.500-14 0z" fill="#1B1F2A" />
                <circle cx="17.200" cy="17.500" r=".95" fill="#1B1F2A" />
                <circle cx="22.800" cy="17.500" r=".95" fill="#1B1F2A" />
                <path d="M17.500 21.200q2.500 2.100 5 0" stroke="#8A4B3A" strokeWidth="1" strokeLinecap="round" fill="none" />
            </g>
        </svg>
    );
}

export function IllustratedAvatar2({ className = '', width = 40, height = 40, ...rest }) {
    const uid = useId();
    const clipId = `av2-clip-${uid}`;
    return (
        <svg width={width} height={height} viewBox="0 0 40 40" className={className} {...rest}>
            <defs>
                <clipPath id={clipId}>
                    <circle cx="20" cy="20" r="20" />
                </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
                <rect width="40" height="40" fill="#8FB0FF" />
                <path d="M4 41c0-8 6.500-12.500 16-12.500S36 33 36 41z" fill="#1F4FD6" />
                <rect x="17" y="23" width="6" height="7" rx="2" fill="#C58B63" />
                <path d="M16.200 28.800 20 33.500l3.800-4.700z" fill="#C58B63" />
                <circle cx="12.9" cy="18" r="1.5" fill="#C58B63" />
                <circle cx="27.1" cy="18" r="1.5" fill="#C58B63" />
                <ellipse cx="20" cy="17.500" rx="7" ry="8" fill="#C58B63" />
                <path d="M13.200 14.500c0-5.500 3.300-8.500 6.800-8.500s6.800 3 6.800 8.500c-2-2.800-4.800-3.800-6.800-3.800s-4.800 1-6.800 3.800z" fill="#121826" />
                <path d="M13.300 19c.4 5.500 3 8.700 6.700 8.700s6.300-3.200 6.700-8.700c-1.500 2.200-3.700 3.300-6.700 3.300s-5.200-1.100-6.700-3.300z" fill="#121826" />
                <circle cx="17.200" cy="17.500" r=".95" fill="#1B1F2A" />
                <circle cx="22.800" cy="17.500" r=".95" fill="#1B1F2A" />
                <path d="M17.500 21.200q2.500 2.100 5 0" stroke="#EAB9A0" strokeWidth="1" strokeLinecap="round" fill="none" />
            </g>
        </svg>
    );
}

export function IllustratedAvatar3({ className = '', width = 40, height = 40, ...rest }) {
    const uid = useId();
    const clipId = `av3-clip-${uid}`;
    return (
        <svg width={width} height={height} viewBox="0 0 40 40" className={className} {...rest}>
            <defs>
                <clipPath id={clipId}>
                    <circle cx="20" cy="20" r="20" />
                </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
                <rect width="40" height="40" fill="#BFD3FF" />
                <path d="M4 41c0-8 6.500-12.500 16-12.500S36 33 36 41z" fill="#2A66FF" />
                <rect x="17" y="23" width="6" height="7" rx="2" fill="#E3AE88" />
                <path d="M16.200 28.800 20 33.500l3.800-4.700z" fill="#E3AE88" />
                <path d="M16.200 28.800 20 33.500 14.500 31zM23.800 28.800 20 33.500l5.500-2.500z" fill="#fff" />
                <circle cx="12.9" cy="18" r="1.5" fill="#E3AE88" />
                <circle cx="27.1" cy="18" r="1.5" fill="#E3AE88" />
                <ellipse cx="20" cy="17.500" rx="7" ry="8" fill="#E3AE88" />
                <circle cx="20" cy="6.500" r="4.500" fill="#3B2A22" />
                <path d="M12.800 16c0-5 3-8 7.200-8s7.200 3 7.200 8c-2-3-4.500-4.200-7.200-4.200S14.800 13 12.800 16z" fill="#3B2A22" />
                <circle cx="12.900" cy="21" r="1" fill="#fff" />
                <circle cx="27.100" cy="21" r="1" fill="#fff" />
                <circle cx="17.200" cy="17.500" r=".95" fill="#1B1F2A" />
                <circle cx="22.800" cy="17.500" r=".95" fill="#1B1F2A" />
                <path d="M17.500 21.200q2.500 2.100 5 0" stroke="#8A4B3A" strokeWidth="1" strokeLinecap="round" fill="none" />
            </g>
        </svg>
    );
}

export function IllustratedAvatar4({ className = '', width = 40, height = 40, ...rest }) {
    const uid = useId();
    const clipId = `av4-clip-${uid}`;
    return (
        <svg width={width} height={height} viewBox="0 0 40 40" className={className} {...rest}>
            <defs>
                <clipPath id={clipId}>
                    <circle cx="20" cy="20" r="20" />
                </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
                <rect width="40" height="40" fill="#1F4FD6" />
                <path d="M4 41c0-8 6.500-12.500 16-12.500S36 33 36 41z" fill="#BFD3FF" />
                <rect x="17" y="23" width="6" height="7" rx="2" fill="#F0C6A4" />
                <path d="M16.200 28.800 20 33.500l3.800-4.700z" fill="#F0C6A4" />
                <path d="M15.500 29.200c1.200 3 2.700 4.300 4.500 4.300s3.300-1.300 4.500-4.300" stroke="#8FB0FF" strokeWidth="1.400" fill="none" strokeLinecap="round" />
                <circle cx="12.9" cy="18" r="1.5" fill="#F0C6A4" />
                <circle cx="27.1" cy="18" r="1.5" fill="#F0C6A4" />
                <ellipse cx="20" cy="17.500" rx="7" ry="8" fill="#F0C6A4" />
                <path d="M12.800 15c0-5.500 3-8.500 7.200-8.500s7.200 3 7.200 8.500c-1-3-3.500-4.500-7.200-4.500S13.800 12 12.800 15z" fill="#5B3A29" />
                <circle cx="17.200" cy="17.500" r="2.800" stroke="#121826" strokeWidth=".9" fill="none" />
                <circle cx="22.800" cy="17.500" r="2.800" stroke="#121826" strokeWidth=".9" fill="none" />
                <path d="M20 17.300h0" stroke="#121826" strokeWidth=".9" />
                <circle cx="17.200" cy="17.500" r=".95" fill="#1B1F2A" />
                <circle cx="22.800" cy="17.500" r=".95" fill="#1B1F2A" />
                <path d="M17.500 21.200q2.500 2.100 5 0" stroke="#8A4B3A" strokeWidth="1" strokeLinecap="round" fill="none" />
            </g>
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
 * Accessible Avatar component supporting image, deterministic illustrated fallback
 * from userId, explicit illustratedVariant (1..4), or crisp initials fallback.
 *
 * @param {object} props
 * @param {string} [props.src]
 * @param {string} [props.alt]
 * @param {string} [props.name]
 * @param {string} [props.userId] - Used to deterministically pick 1 of 4 illustrated defaults if no photo
 * @param {number} [props.illustratedVariant] - Explicit 1, 2, 3, or 4
 * @param {'xs' | 'sm' | 'md' | 'lg' | 'xl'} [props.size='md']
 * @param {string} [props.className]
 */
export function Avatar({
    src,
    alt = '',
    name = '',
    userId,
    illustratedVariant,
    size = 'md',
    className = '',
}) {
    const [imageError, setImageError] = useState(false);

    const sizeClasses = {
        xs: 'w-6 h-6 text-[10px]',
        sm: 'w-8 h-8 text-eyebrow',
        md: 'w-9 h-9 text-meta font-semibold',
        lg: 'w-10 h-10 text-body font-bold',
        xl: 'w-16 h-16 text-hero font-bold',
    }[size] || 'w-9 h-9 text-meta font-semibold';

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

    const resolvedVariant =
        illustratedVariant && illustratedVariant >= 1 && illustratedVariant <= 4
            ? illustratedVariant
            : userId
            ? getDeterministicAvatarVariant(userId)
            : null;

    if (resolvedVariant) {
        const Comp = ILLUSTRATED_COMPONENTS[resolvedVariant - 1];
        return (
            <Comp
                role="img"
                aria-label={alt || name || `Avatar ${resolvedVariant}`}
                data-initials={getInitials(name)}
                className={`rounded-full shrink-0 block ${sizeClasses} ${className}`}
            />
        );
    }

    const initials = getInitials(name);

    return (
        <div
            aria-label={alt || name || 'User Avatar'}
            className={`
                rounded-full shrink-0 flex items-center justify-center select-none
                bg-pill-blue-bg text-pill-blue-text font-bold
                ${sizeClasses}
                ${className}
            `}
        >
            {initials}
        </div>
    );
}

export default Avatar;
