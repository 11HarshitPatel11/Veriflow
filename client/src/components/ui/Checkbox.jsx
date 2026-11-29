import React from 'react';
import { Check } from 'lucide-react';

/**
 * Accessible Checkbox component with Veriflow brand styling.
 *
 * @param {object} props
 * @param {boolean} [props.checked=false]
 * @param {(checked: boolean) => void} [props.onChange]
 * @param {string} [props.label]
 * @param {string} [props.description]
 * @param {boolean} [props.disabled=false]
 * @param {string} [props.className]
 */
export const Checkbox = React.forwardRef(function Checkbox(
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
    const checkboxId = id || autoId;

    const handleChange = (e) => {
        if (disabled) return;
        onChange?.(e.target.checked);
    };

    return (
        <label
            htmlFor={checkboxId}
            className={`
                inline-flex items-start gap-2.5 select-none
                ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
                ${className}
            `}
        >
            <div className="relative flex items-center justify-center mt-0.5">
                <input
                    ref={ref}
                    id={checkboxId}
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={handleChange}
                    className="sr-only peer"
                    {...rest}
                />
                <div
                    className={`
                        w-4.5 h-4.5 rounded-sm border flex items-center justify-center
                        transition-all duration-hover ease-veriflow
                        peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-frame
                        ${checked
                            ? 'bg-brand border-brand text-white'
                            : 'bg-card border-line hover:border-line/80 text-transparent'
                        }
                    `}
                >
                    <Check className={`w-3 h-3 stroke-[2.5] ${checked ? 'opacity-100 scale-100' : 'opacity-0 scale-75'} transition-all duration-hover`} />
                </div>
            </div>

            {(label || description) && (
                <div className="flex flex-col text-left">
                    {label && <span className="text-body font-medium text-ink leading-tight">{label}</span>}
                    {description && <span className="text-meta text-muted mt-0.5">{description}</span>}
                </div>
            )}
        </label>
    );
});

export default Checkbox;
