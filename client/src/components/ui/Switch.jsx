import React from 'react';

/**
 * Accessible Switch toggle component.
 *
 * @param {object} props
 * @param {boolean} [props.checked=false]
 * @param {(checked: boolean) => void} [props.onChange]
 * @param {string} [props.label]
 * @param {string} [props.description]
 * @param {boolean} [props.disabled=false]
 * @param {string} [props.className]
 */
export const Switch = React.forwardRef(function Switch(
    {
        checked = false,
        onChange,
        label,
        description,
        disabled = false,
        className = '',
        id,
        ...rest
    },
    ref
) {
    const autoId = React.useId();
    const switchId = id || autoId;

    const handleToggle = () => {
        if (disabled) return;
        onChange?.(!checked);
    };

    const handleKeyDown = (e) => {
        if (disabled) return;
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onChange?.(!checked);
        }
    };

    return (
        <div className={`inline-flex items-center gap-3 select-none ${className}`}>
            <button
                ref={ref}
                id={switchId}
                type="button"
                role="switch"
                aria-checked={checked}
                disabled={disabled}
                onClick={handleToggle}
                onKeyDown={handleKeyDown}
                className={`
                    relative inline-flex items-center w-11 h-6 p-0.5 rounded-full shrink-0
                    border transition-colors duration-toggle ease-veriflow
                    focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-frame
                    ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer active:scale-97'}
                    ${checked ? 'bg-brand border-brand' : 'bg-card border-line hover:border-line/80'}
                `}
                {...rest}
            >
                <span
                    className={`
                        w-5 h-5 rounded-full bg-white shadow-sm pointer-events-none
                        transition-transform duration-toggle ease-veriflow
                        ${checked ? 'translate-x-5' : 'translate-x-0'}
                    `}
                />
            </button>

            {(label || description) && (
                <div className="flex flex-col text-left">
                    {label && (
                        <label htmlFor={switchId} className="text-body font-medium text-ink cursor-pointer">
                            {label}
                        </label>
                    )}
                    {description && <span className="text-meta text-muted">{description}</span>}
                </div>
            )}
        </div>
    );
});

export default Switch;
