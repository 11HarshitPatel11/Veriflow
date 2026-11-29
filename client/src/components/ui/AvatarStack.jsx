import React from 'react';
import Avatar from './Avatar';

/**
 * AvatarStack component for overlapping group avatars.
 *
 * @param {object} props
 * @param {Array<{ id?: string, name?: string, src?: string, illustratedVariant?: number }>} props.avatars
 * @param {number} [props.max=4]
 * @param {'xs' | 'sm' | 'md'} [props.size='sm']
 * @param {string} [props.className]
 */
export function AvatarStack({
    avatars = [],
    max = 4,
    size = 'sm',
    className = '',
}) {
    const visible = avatars.slice(0, max);
    const extraCount = avatars.length - max;

    const extraSizeClasses = {
        xs: 'w-6 h-6 text-[10px]',
        sm: 'w-8 h-8 text-eyebrow',
        md: 'w-10 h-10 text-meta',
    }[size] || 'w-8 h-8 text-eyebrow';

    return (
        <div className={`flex items-center -space-x-2 select-none ${className}`}>
            {visible.map((av, idx) => (
                <div key={av.id || idx} className="ring-2 ring-card rounded-full shrink-0">
                    <Avatar
                        src={av.src}
                        name={av.name}
                        illustratedVariant={av.illustratedVariant}
                        size={size}
                    />
                </div>
            ))}

            {extraCount > 0 && (
                <div
                    className={`
                        rounded-full ring-2 ring-card shrink-0 flex items-center justify-center
                        bg-pill-neutral-bg text-pill-neutral-text font-bold uppercase
                        ${extraSizeClasses}
                    `}
                >
                    +{extraCount}
                </div>
            )}
        </div>
    );
}

export default AvatarStack;
