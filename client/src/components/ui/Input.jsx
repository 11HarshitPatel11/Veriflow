import React from 'react';

/**
 * Accessible Input component adhering to Veriflow design tokens.
 *
 * @param {object} props
 * @param {string} [props.label]
 * @param {string} [props.error]
 * @param {string} [props.helperText]
 * @param {React.ReactNode} [props.leftIcon]
 * @param {React.ReactNode} [props.rightIcon]
 * @param {string} [props.className]
 * @param {React.InputHTMLAttributes<HTMLInputElement>} props.rest
 */
export const Input = React.forwardRef(function Input(
    {
        label,
        error,
        helperText,
        leftIcon,
        rightIcon,
        className = '',
        disabled = false,
        id,
        ...rest
    },
    ref
) {
    const autoId = React.useId();
    const inputId = id || autoId;
    const errorId = error ? `${inputId}-error` : undefined;
    const helperId = helperText ? `${inputId}-helper` : undefined;

    return (
        <div className="w-full flex flex-col gap-1.5">
            {label && (
                <label htmlFor={inputId} className="text-meta font-medium text-ink select-none">
                    {label}
                </label>
            )}

            <div className="relative flex items-center w-full">
                {leftIcon && (
                    <div className="absolute left-3.5 flex items-center pointer-events-none text-muted">
                        {leftIcon}
                    </div>
                )}

                <input
                    ref={ref}
                    id={inputId}
                    disabled={disabled}
                    aria-invalid={Boolean(error)}
                    aria-describedby={errorId || helperId}
                    className={`
                        w-full h-control-md px-3.5 text-body rounded-row
                        bg-card text-ink placeholder:text-muted
                        border transition-all duration-hover ease-veriflow
                        focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 focus:ring-offset-frame
                        ${leftIcon ? 'pl-10' : ''}
                        ${rightIcon ? 'pr-10' : ''}
                        ${error
                            ? 'border-coral focus:border-coral focus:ring-coral'
                            : 'border-line hover:border-line/80 focus:border-brand'
                        }
                        ${disabled ? 'opacity-50 cursor-not-allowed bg-hover' : ''}
                        ${className}
                    `}
                    {...rest}
                />

                {rightIcon && (
                    <div className="absolute right-3.5 flex items-center text-muted">
                        {rightIcon}
                    </div>
                )}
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

export default Input;
