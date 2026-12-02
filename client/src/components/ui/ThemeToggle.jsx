import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/themeContextDef';

/**
 * ThemeToggle component matching Veriflow reference `.tg`:
 * 68x36 pill on navy frame, sliding 28px blue thumb (250ms ease-veriflow).
 *
 * @param {object} props
 * @param {string} [props.className]
 */
export function ThemeToggle({ className = '' }) {
    const { toggleTheme, isDark } = useTheme();

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleTheme();
        }
    };

    return (
        <button
            type="button"
            role="switch"
            aria-checked={isDark}
            aria-label="Toggle light theme"
            title="Toggle light theme"
            tabIndex={0}
            onClick={toggleTheme}
            onKeyDown={handleKeyDown}
            className={`
                relative inline-flex items-center justify-between w-[68px] h-[36px] px-[9px] rounded-[18px]
                bg-navy-2 border border-navy-line text-white
                hover:border-brand-tint
                transition-colors duration-hover ease-veriflow
                focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame
                cursor-pointer select-none shrink-0
                ${className}
            `}
        >
            {/* 250ms Sliding Blue Thumb (left=3px in dark, +32px in light) */}
            <span
                aria-hidden="true"
                className={`
                    absolute top-[3px] left-[3px] w-[28px] h-[28px] rounded-full bg-brand
                    transition-transform duration-toggle ease-veriflow
                    ${isDark ? 'translate-x-0' : 'translate-x-[32px]'}
                `}
            />

            {/* Icons rendered above thumb in crisp white */}
            <Moon className="relative z-10 w-[15px] h-[15px] text-white shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <Sun className="relative z-10 w-[15px] h-[15px] text-white shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </button>
    );
}

export default ThemeToggle;
