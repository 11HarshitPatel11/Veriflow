import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import IconButton from './IconButton';

/**
 * Accessible Modal dialog with complete focus trap, Esc-to-close, and return-focus.
 *
 * @param {object} props
 * @param {boolean} props.isOpen
 * @param {() => void} props.onClose
 * @param {string} [props.title]
 * @param {string} [props.description]
 * @param {React.ReactNode} props.children
 * @param {React.ReactNode} [props.footer]
 * @param {string} [props.maxWidth='max-w-md']
 * @param {string} [props.className]
 */
export function Modal({
    isOpen,
    onClose,
    title,
    description,
    children,
    footer,
    maxWidth = 'max-w-md',
    className = '',
}) {
    const dialogRef = useRef(null);
    const triggerElementRef = useRef(null);

    // Save previous focus and focus the modal on open
    useEffect(() => {
        if (isOpen) {
            triggerElementRef.current = document.activeElement;
            const focusable = dialogRef.current?.querySelectorAll(
                'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
            );
            if (focusable && focusable.length > 0) {
                focusable[0].focus();
            }
        } else if (triggerElementRef.current) {
            triggerElementRef.current.focus();
        }
    }, [isOpen]);

    // Focus trap and Esc handler
    const handleKeyDown = (e) => {
        if (!isOpen) return;

        if (e.key === 'Escape') {
            e.preventDefault();
            onClose?.();
            return;
        }

        if (e.key === 'Tab') {
            const focusableElements = dialogRef.current?.querySelectorAll(
                'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            );
            if (!focusableElements || focusableElements.length === 0) return;

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            if (e.shiftKey) {
                if (document.activeElement === firstElement) {
                    e.preventDefault();
                    lastElement.focus();
                }
            } else {
                if (document.activeElement === lastElement) {
                    e.preventDefault();
                    firstElement.focus();
                }
            }
        }
    };

    if (!isOpen) return null;

    const titleId = title ? 'modal-title' : undefined;
    const descId = description ? 'modal-description' : undefined;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onKeyDown={handleKeyDown}
        >
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-frame/80 backdrop-blur-sm transition-opacity duration-hover ease-veriflow"
                onClick={onClose}
                aria-hidden="true"
            />

            {/* Dialog Container */}
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descId}
                className={`
                    relative z-10 w-full ${maxWidth} rounded-card p-6
                    bg-card border border-line shadow-2xl
                    transition-all duration-entrance ease-veriflow
                    ${className}
                `}
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                        {title && (
                            <h2 id={titleId} className="text-hero font-bold text-ink">
                                {title}
                            </h2>
                        )}
                        {description && (
                            <p id={descId} className="text-body text-muted mt-1">
                                {description}
                            </p>
                        )}
                    </div>
                    <IconButton
                        icon={<X className="w-4 h-4" strokeWidth={1.75} />}
                        aria-label="Close dialog"
                        size="sm"
                        onClick={onClose}
                        className="-mr-2 -mt-2"
                    />
                </div>

                {/* Body */}
                <div className="text-body text-ink">
                    {children}
                </div>

                {/* Footer */}
                {footer && (
                    <div className="mt-6 pt-4 border-t border-line flex items-center justify-end gap-3">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}

export const Drawer = Modal;
export default Modal;
