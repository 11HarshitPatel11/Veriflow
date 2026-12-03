import React, { useState, useRef, useEffect } from 'react';

/**
 * @typedef {{ id: string, label: string, icon?: React.ReactNode, danger?: boolean, onClick?: () => void }} MenuItem
 */

/**
 * Accessible Dropdown / Menu component.
 *
 * @param {object} props
 * @param {React.ReactNode} props.trigger - Trigger element/button
 * @param {MenuItem[]} props.items
 * @param {'left' | 'right'} [props.align='right']
 * @param {string} [props.className]
 */
export function Dropdown({
    trigger,
    items = [],
    align = 'right',
    className = '',
}) {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef(null);
    const triggerRef = useRef(null);
    const itemRefs = useRef([]);

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen]);

    // Handle Esc key
    const handleKeyDown = (e) => {
        if (!isOpen) return;

        if (e.key === 'Escape') {
            e.preventDefault();
            setIsOpen(false);
            triggerRef.current?.focus();
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            const nextIdx = (itemRefs.current.findIndex(el => el === document.activeElement) + 1) % items.length;
            itemRefs.current[nextIdx]?.focus();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const currIdx = itemRefs.current.findIndex(el => el === document.activeElement);
            const prevIdx = (currIdx - 1 + items.length) % items.length;
            itemRefs.current[prevIdx]?.focus();
        }
    };

    return (
        <div ref={containerRef} className={`relative inline-block text-left ${className}`} onKeyDown={handleKeyDown}>
            <div
                ref={triggerRef}
                onClick={() => setIsOpen(!isOpen)}
                aria-haspopup="menu"
                aria-expanded={isOpen}
            >
                {trigger}
            </div>

            {isOpen && (
                <div
                    role="menu"
                    className={`
                        absolute z-50 mt-2 w-56 rounded-card p-1.5
                        bg-card border border-line shadow-2xl select-none
                        transition-all duration-hover ease-veriflow
                        ${align === 'right' ? 'right-0' : 'left-0'}
                    `}
                >
                    {items.map((item, idx) => (
                        <button
                            key={item.id}
                            ref={el => (itemRefs.current[idx] = el)}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setIsOpen(false);
                                item.onClick?.();
                            }}
                            className={`
                                w-full flex items-center gap-2.5 px-3 py-2 text-body rounded-row
                                text-left transition-colors duration-hover ease-veriflow
                                focus:outline-none focus:bg-hover
                                ${item.danger
                                    ? 'text-coral hover:bg-coral/10 hover:text-coral'
                                    : 'text-muted hover:text-ink hover:bg-hover'
                                }
                            `}
                        >
                            {item.icon && <span className="inline-flex shrink-0">{item.icon}</span>}
                            <span>{item.label}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export const Menu = Dropdown;
export default Dropdown;
