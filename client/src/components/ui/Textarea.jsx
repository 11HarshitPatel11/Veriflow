import React from 'react';

/**
 * Accessible Textarea component for multi-line inputs.
 *
 * @param {object} props
 * @param {string} [props.label]
 * @param {string} [props.error]
 * @param {string} [props.helperText]
 * @param {string} [props.className]
 * @param {React.TextareaHTMLAttributes<HTMLTextAreaElement>} props.rest
 */
export const Textarea = React.forwardRef(function Textarea(
    {
        label,
        error,
        helperText,
        className = '',
        disabled = false,
        id,
        rows = 4,
        ...rest
    },
    ref
) {
    const autoId = React.useId();
    const textareaId = id || autoId;
    const errorId = error ? `${textareaId}-error` : undefined;
    const helperId = helperText ? `${textareaId}-helper` : undefined;

    return (
        <div className="w-full flex flex-col gap-1.5">
            {label && (
                <label htmlFor={textareaId} className="text-meta font-medium text-ink select-none">
                    {label}
                </label>
            )}

            <textarea
                ref={ref}
                id={textareaId}
                disabled={disabled}
                rows={rows}
                aria-invalid={Boolean(error)}
                aria-describedby={errorId || helperId}
                className={`
                    w-full p-3.5 text-body rounded-row
                    bg-card text-ink placeholder:text-muted
                    border transition-all duration-hover ease-veriflow resize-y
                    focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 focus:ring-offset-frame
                    ${error
                        ? 'border-coral focus:border-coral focus:ring-coral'
                        : 'border-line hover:border-line/80 focus:border-brand'
                    }
                    ${disabled ? 'opacity-50 cursor-not-allowed bg-hover' : ''}
                    ${className}
                `}
                {...rest}
            />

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

export default Textarea;
