import React from 'react';

/**
 * ListRow component for data lists and activity feeds.
 * Uses strict 16px row padding (py-4 px-4) and 12px border radius.
 *
 * @param {object} props
 * @param {boolean} [props.interactive=true]
 * @param {() => void} [props.onClick]
 * @param {React.ReactNode} props.children
 * @param {string} [props.className]
 */
export function ListRow({
    interactive = true,
    onClick,
    children,
    className = '',
    ...rest
}) {
    const isClickable = Boolean(onClick) || interactive;

    return (
        <div
            onClick={onClick}
            className={`
                flex items-center justify-between py-4 px-4 rounded-row
                transition-colors duration-hover ease-veriflow select-none
                ${isClickable ? 'hover:bg-hover cursor-pointer active:scale-97' : ''}
                ${className}
            `}
            {...rest}
        >
            {children}
        </div>
    );
}

export default ListRow;
