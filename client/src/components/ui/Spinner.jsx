import React from 'react';

/**
 * Accessible loading spinner styled with Veriflow tokens.
 *
 * @param {object} props
 * @param {number} [props.size=16]
 * @param {string} [props.className]
 */
export function Spinner({ size = 16, className = '' }) {
    return (
        <span
            role="status"
            aria-label="Loading"
            style={{ width: size, height: size }}
            className={`inline-block border-2 border-current border-t-transparent rounded-full animate-spin shrink-0 ${className}`}
        >
            <span className="sr-only">Loading...</span>
        </span>
    );
}

export default Spinner;
