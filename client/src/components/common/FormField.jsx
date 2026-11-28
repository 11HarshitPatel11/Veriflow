import React, { useId } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs) {
    return twMerge(clsx(inputs));
}

export const FormField = ({
    label,
    id: propId,
    error,
    description,
    required = false,
    className = '',
    children,
}) => {
    const generatedId = useId();
    const id = propId || generatedId;
    const errorId = `${id}-error`;
    const descriptionId = `${id}-description`;

    const errorMessage = typeof error === 'string' ? error : error?.message;

    return (
        <div className={cn('space-y-1.5 text-left', className)}>
            {label && (
                <label
                    htmlFor={id}
                    className="block text-sm font-medium text-slate-300"
                >
                    {label}
                    {required && <span className="text-red-400 ml-1" aria-hidden="true">*</span>}
                </label>
            )}

            {description && (
                <p id={descriptionId} className="text-xs text-slate-400">
                    {description}
                </p>
            )}

            <div className="relative">
                {typeof children === 'function'
                    ? children({
                          id,
                          errorId,
                          descriptionId,
                          isInvalid: Boolean(errorMessage),
                          'aria-invalid': errorMessage ? 'true' : 'false',
                          'aria-describedby': errorMessage
                              ? errorId
                              : description
                              ? descriptionId
                              : undefined,
                      })
                    : React.isValidElement(children)
                    ? React.cloneElement(children, {
                          id: children.props.id || id,
                          'aria-invalid': errorMessage ? 'true' : 'false',
                          'aria-describedby': errorMessage
                              ? errorId
                              : description
                              ? descriptionId
                              : undefined,
                          className: cn(
                              children.props.className,
                              errorMessage && 'border-red-500/80 focus:border-red-500 focus:ring-red-500/20'
                          ),
                      })
                    : children}
            </div>

            {errorMessage && (
                <p
                    id={errorId}
                    role="alert"
                    aria-live="polite"
                    className="text-xs text-red-400 font-medium mt-1 animate-slide-up"
                >
                    {errorMessage}
                </p>
            )}
        </div>
    );
};

export default FormField;
