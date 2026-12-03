import React from 'react';

/**
 * Standard Card container adhering strictly to the 8px spatial grid (24px padding, 16px radius).
 *
 * @param {object} props
 * @param {boolean} [props.interactive=false]
 * @param {React.ReactNode} props.children
 * @param {string} [props.className]
 */
export function Card({
    interactive = false,
    children,
    className = '',
    ...rest
}) {
    return (
        <div
            className={`
                bg-card border border-line rounded-card p-[24px] max-[860px]:p-[20px] min-w-0
                transition-all duration-hover ease-veriflow
                ${interactive ? 'hover:border-line/80 hover:bg-hover/50 cursor-pointer active:scale-97' : ''}
                ${className}
            `}
            {...rest}
        >
            {children}
        </div>
    );
}

export default Card;
