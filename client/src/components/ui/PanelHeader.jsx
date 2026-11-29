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
    className = '',
}) {
    return (
        <div className={`flex items-center justify-between gap-4 mb-4 select-none ${className}`}>
            <span className="text-eyebrow font-bold uppercase tracking-[0.12em] text-muted">
                {title}
            </span>
            {meta && (
                <div className="flex items-center gap-2 text-meta text-muted">
                    {meta}
                </div>
            )}
        </div>
    );
}

export default PanelHeader;
