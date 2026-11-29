import React, { useState, useEffect, useCallback } from 'react';
import { ThemeContext } from './themeContextDef';
import { getInitialTheme, applyTheme } from './themeUtils';

/**
 * ThemeProvider component managing global data-theme state
 */
export function ThemeProvider({ children }) {
    const [theme, setThemeState] = useState(() => getInitialTheme());

    const setTheme = useCallback((newTheme) => {
        const resolved = newTheme === 'light' ? 'light' : 'dark';
        setThemeState(resolved);
        applyTheme(resolved);
    }, []);

    const toggleTheme = useCallback(() => {
        setThemeState((current) => {
            const next = current === 'dark' ? 'light' : 'dark';
            applyTheme(next);
            return next;
        });
    }, []);

    useEffect(() => {
        applyTheme(theme);
    }, [theme]);

    const value = {
        theme,
        isDark: theme === 'dark',
        setTheme,
        toggleTheme,
    };

    return (
        <ThemeContext.Provider value={value}>
            {children}
        </ThemeContext.Provider>
    );
}

export default ThemeProvider;
