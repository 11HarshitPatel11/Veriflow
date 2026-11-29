import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getInitialTheme, applyTheme, STORAGE_KEY } from '../context/ThemeContext';

describe('Veriflow Theme System (data-theme & persistence)', () => {
    let mockStorage;
    let mockDoc;
    let attributes;

    beforeEach(() => {
        const store = {};
        mockStorage = {
            getItem: vi.fn((key) => store[key] !== undefined ? store[key] : null),
            setItem: vi.fn((key, val) => { store[key] = String(val); }),
            removeItem: vi.fn((key) => { delete store[key]; }),
            clear: vi.fn(() => { Object.keys(store).forEach(k => delete store[k]); }),
        };

        attributes = {};
        mockDoc = {
            documentElement: {
                getAttribute: vi.fn((attr) => attributes[attr] || null),
                setAttribute: vi.fn((attr, val) => { attributes[attr] = String(val); }),
                removeAttribute: vi.fn((attr) => { delete attributes[attr]; }),
            }
        };
    });

    it('defaults to dark when localStorage is empty and system preference is not light', () => {
        const mockWindow = {
            matchMedia: vi.fn().mockReturnValue({ matches: false }),
        };

        const theme = getInitialTheme(mockStorage, mockWindow, mockDoc);
        expect(theme).toBe('dark');
    });

    it('uses prefers-color-scheme on first visit when no localStorage choice exists', () => {
        const mockWindow = {
            matchMedia: vi.fn().mockImplementation((query) => ({
                matches: query === '(prefers-color-scheme: light)',
            })),
        };

        const theme = getInitialTheme(mockStorage, mockWindow, mockDoc);
        expect(theme).toBe('light');
    });

    it('respects stored localStorage choice over prefers-color-scheme on return visits', () => {
        mockStorage.setItem(STORAGE_KEY, 'dark');

        const mockWindow = {
            matchMedia: vi.fn().mockReturnValue({ matches: true }), // System prefers light
        };

        const theme = getInitialTheme(mockStorage, mockWindow, mockDoc);
        expect(theme).toBe('dark');
        expect(mockStorage.getItem).toHaveBeenCalledWith(STORAGE_KEY);
    });

    it('applyTheme sets data-theme attribute on <html> and saves to localStorage', () => {
        applyTheme('light', mockStorage, mockDoc);
        expect(mockDoc.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'light');
        expect(mockStorage.setItem).toHaveBeenCalledWith(STORAGE_KEY, 'light');

        applyTheme('dark', mockStorage, mockDoc);
        expect(mockDoc.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'dark');
        expect(mockStorage.setItem).toHaveBeenCalledWith(STORAGE_KEY, 'dark');
    });
});
