import React from 'react';

/**
 * Veriflow brand mark & wordmark ported verbatim from docs/design/veriflow-overview-reference.html.
 */
export function VeriflowLogo({ className = '' }) {
    return (
        <div className={`flex items-center gap-[10px] text-white font-bold tracking-[-0.02em] text-[20px] leading-[1.45] select-none ${className}`}>
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
                <rect width="28" height="28" rx="8" fill="#2A66FF" />
                <path
                    d="M7 14.500 12 19.500C14.500 14 18 10.500 22 9"
                    stroke="#fff"
                    strokeWidth="2.600"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
            <span>
                Veri<b className="text-brand-tint font-bold">flow</b>
            </span>
        </div>
    );
}

export default VeriflowLogo;
