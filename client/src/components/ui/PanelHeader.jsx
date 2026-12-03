import React from 'react';

/**
 * PanelHeader component standardizing section headers:
 * 12px uppercase bold label with 0.12em tracking + right-aligned meta content.
 *
 * @param {object} props
 * @param {string} props.title - Uppercase section title
 * @param {React.ReactNode} [props.meta] - Count badge, action, or date
 * @param {string} [props.className]
 */
export function PanelHeader({
    title,
    meta,
    titleClassName = '',
    metaClassName = '',
    className = '',
}) {
    return (
        <div className={`flex items-center gap-[12px] mb-[8px] min-h-[24px] select-none ${className}`}>
            <h2 className={`m-0 text-[12px] font-bold uppercase tracking-[0.12em] leading-[1.45] text-muted ${titleClassName}`}>
                {title}
            </h2>
            {meta && (
                <small className={`ml-auto text-[12px] leading-[1.45] text-muted flex items-center gap-[6px] ${metaClassName}`}>
                    {meta}
                </small>
            )}
        </div>
    );
}

export default PanelHeader;
