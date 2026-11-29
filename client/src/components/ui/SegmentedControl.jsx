import React, { useRef } from 'react';

/**
 * Accessible SegmentedControl component.
 *
 * @param {object} props
 * @param {Array<{ value: string, label: React.ReactNode, icon?: React.ReactNode }>} props.options
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 * @param {string} [props.className]
 * @param {string} [props.ariaLabel='Segment selection']
 */
export function SegmentedControl({
    options = [],
    value,
    onChange,
    className = '',
    ariaLabel = 'Segment selection',
}) {
    const itemRefs = useRef([]);

    const handleKeyDown = (e, index) => {
        if (options.length === 0) return;

        let targetIndex = index;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            targetIndex = (index + 1) % options.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            targetIndex = (index - 1 + options.length) % options.length;
        } else if (e.key === 'Home') {
            e.preventDefault();
            targetIndex = 0;
        } else if (e.key === 'End') {
            e.preventDefault();
            targetIndex = options.length - 1;
        }

        if (targetIndex !== index) {
            onChange?.(options[targetIndex].value);
            itemRefs.current[targetIndex]?.focus();
        }
    };

    return (
        <div
            role="radiogroup"
            aria-label={ariaLabel}
            className={`
                inline-flex items-center p-1 rounded-control
                bg-card border border-line gap-1 select-none
                ${className}
            `}
        >
            {options.map((option, idx) => {
                const isSelected = option.value === value;
                return (
                    <button
                        key={option.value}
                        ref={el => (itemRefs.current[idx] = el)}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        tabIndex={isSelected ? 0 : -1}
                        onClick={() => onChange?.(option.value)}
                        onKeyDown={(e) => handleKeyDown(e, idx)}
                        className={`
                            relative inline-flex items-center justify-center gap-1.5 px-3 py-1.5
                            text-meta font-semibold rounded-sm transition-all duration-toggle ease-veriflow
                            focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 focus-visible:ring-offset-card
                            active:scale-97 cursor-pointer
                            ${isSelected
                                ? 'bg-[var(--nav-active-pill)] text-[var(--nav-active-text)] shadow-sm'
                                : 'text-muted hover:text-ink hover:bg-hover'
                            }
                        `}
                    >
                        {option.icon && <span className="inline-flex shrink-0">{option.icon}</span>}
                        <span>{option.label}</span>
                    </button>
                );
            })}
        </div>
    );
}

export default SegmentedControl;
