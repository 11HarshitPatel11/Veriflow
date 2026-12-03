import React from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * Accessible Select component with custom chevron and token styling.
 *
 * @param {object} props
 * @param {string} [props.label]
 * @param {string} [props.error]
 * @param {string} [props.helperText]
 * @param {Array<{ value: string|number, label: string }>} [props.options]
 * @param {string} [props.className]
 * @param {React.SelectHTMLAttributes<HTMLSelectElement>} props.rest
 */
export const Select = React.forwardRef(function Select(
    {
        label,
        error,
        helperText,
        options = [],
        children,
        className = '',
        disabled = false,
        id,
        ...rest
    },
    ref
) {
    const autoId = React.useId();
    const selectId = id || autoId;
    const errorId = error ? `${selectId}-error` : undefined;
    const helperId = helperText ? `${selectId}-helper` : undefined;

    return (
        <div className="w-full flex flex-col gap-1.5">
            {label && (
                <label htmlFor={selectId} className="text-meta font-medium text-ink select-none">
                    {label}
                </label>
            )}

            <div className="relative flex items-center w-full">
                <select
                    ref={ref}
                    id={selectId}
                    disabled={disabled}
                    aria-invalid={Boolean(error)}
                    aria-describedby={errorId || helperId}
                    className={`
                        w-full h-control-md pl-3.5 pr-10 text-body rounded-row appearance-none
                        bg-card text-ink border transition-all duration-hover ease-veriflow cursor-pointer
                        focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 focus:ring-offset-frame
                        ${error
                            ? 'border-coral focus:border-coral focus:ring-coral'
                            : 'border-line hover:border-line/80 focus:border-brand'
                        }
                        ${disabled ? 'opacity-50 cursor-not-allowed bg-hover' : ''}
                        ${className}
                    `}
                    {...rest}
                >
                    {options.length > 0
                        ? options.map(opt => (
                            <option key={opt.value} value={opt.value} className="bg-card text-ink">
                                {opt.label}
                            </option>
                        ))
                        : children
                    }
                </select>

                <div className="absolute right-3.5 flex items-center pointer-events-none text-muted">
                    <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
                </div>
            </div>

            {error ? (
                <p id={errorId} role="alert" className="text-meta text-coral">
                    {error}
                </p>
            ) : helperText ? (
                <p id={helperId} className="text-meta text-muted">
                    {helperText}
                </p>
            ) : null}
        </div>
    );
});

export default Select;
