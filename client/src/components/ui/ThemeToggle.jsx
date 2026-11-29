import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

/**
 * ThemeToggle component
 * Moon / Sun pill switch with 250ms thumb slide transition, full keyboard accessibility,
 * and high-contrast styling adhering to Veriflow design tokens.
 *
 * @param {object} props
 * @param {string} [props.className]
 */
export function ThemeToggle({ className = '' }) {
    const { theme, toggleTheme, isDark } = useTheme();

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
            aria-label="Toggle dark/light theme"
            tabIndex={0}
            onClick={toggleTheme}
            onKeyDown={handleKeyDown}
            className={`
                relative inline-flex items-center w-14 h-8 p-1 rounded-full
                bg-card border border-line
                hover:border-brand/50 active:scale-97
                transition-all duration-toggle ease-veriflow
                focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-frame
                cursor-pointer select-none
                ${className}
            `}
        >
            {/* Visual icons in background */}
            <div className="absolute inset-0 px-1.5 flex items-center justify-between pointer-events-none text-muted">
                <Moon className={`w-3.5 h-3.5 transition-opacity duration-hover ${isDark ? 'opacity-100 text-brand-tint' : 'opacity-40'}`} strokeWidth={1.75} />
                <Sun className={`w-3.5 h-3.5 transition-opacity duration-hover ${!isDark ? 'opacity-100 text-amber-500' : 'opacity-40'}`} strokeWidth={1.75} />
            </div>

            {/* 250ms Sliding Thumb */}
            <span
                className={`
                    relative z-10 w-6 h-6 rounded-full shadow-sm
                    flex items-center justify-center
                    transition-transform duration-toggle ease-veriflow
                    ${isDark
                        ? 'translate-x-0 bg-brand text-white shadow-brand/20'
                        : 'translate-x-6 bg-white text-ink border border-line'
                    }
                `}
            >
                {isDark ? (
                    <Moon className="w-3.5 h-3.5 text-white" strokeWidth={1.75} />
                ) : (
                    <Sun className="w-3.5 h-3.5 text-ink" strokeWidth={1.75} />
                )}
            </span>
        </button>
    );
}

export default ThemeToggle;
