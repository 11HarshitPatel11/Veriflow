import { createContext, useContext } from 'react';

export const ThemeContext = createContext({
    theme: 'dark',
    isDark: true,
    setTheme: () => {},
    toggleTheme: () => {},
});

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
