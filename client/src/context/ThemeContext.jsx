import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export const STORAGE_KEY = 'veriflow_theme';

export const ThemeContext = createContext({
    theme: 'dark',
    isDark: true,
    setTheme: () => {},
    toggleTheme: () => {},
});

/**
 * Resolves initial theme following Veriflow rules:
 * 1. Checks localStorage for 'veriflow_theme'
 * 2. If first visit, falls back to prefers-color-scheme
 * 3. Defaults to 'dark'
 * @param {Storage} [customStorage]
 * @param {Window} [customWindow]
 * @param {Document} [customDoc]
 * @returns {'dark' | 'light'}
 */
export function getInitialTheme(customStorage = null, customWindow = null, customDoc = null) {
    const storage = customStorage || (typeof window !== 'undefined' && window.localStorage ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null));
    const win = customWindow || (typeof window !== 'undefined' ? window : null);
    const doc = customDoc || (typeof document !== 'undefined' ? document : null);

    try {
        if (storage) {
            const stored = storage.getItem(STORAGE_KEY);
            if (stored === 'dark' || stored === 'light') {
                return stored;
            }
        }

        if (doc && doc.documentElement) {
            const attrTheme = doc.documentElement.getAttribute('data-theme');
            if (attrTheme === 'dark' || attrTheme === 'light') {
                return attrTheme;
            }
        }

        if (win && win.matchMedia && win.matchMedia('(prefers-color-scheme: light)').matches) {
            return 'light';
        }
    } catch {
        // Fallback safely
    }

    return 'dark';
}

/**
 * Applies the theme to the <html> data-theme attribute and persists to localStorage
 * @param {'dark' | 'light'} theme
 * @param {Storage} [customStorage]
 * @param {Document} [customDoc]
 */
export function applyTheme(theme, customStorage = null, customDoc = null) {
    const storage = customStorage || (typeof window !== 'undefined' && window.localStorage ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null));
    const doc = customDoc || (typeof document !== 'undefined' ? document : null);

    if (doc && doc.documentElement) {
        doc.documentElement.setAttribute('data-theme', theme);
    }
    try {
        if (storage) {
            storage.setItem(STORAGE_KEY, theme);
        }
    } catch {
        // Ignore localStorage errors
    }
}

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

/**
 * Hook to access current theme and toggle function
 */
export function useTheme() {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}
