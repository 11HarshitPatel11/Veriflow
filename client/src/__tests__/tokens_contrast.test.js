import { describe, it, expect } from 'vitest';

/**
 * Calculates WCAG 2.1 relative luminance from a hex color string (#RRGGBB).
 * @param {string} hex
 * @returns {number}
 */
function getRelativeLuminance(hex) {
    const cleanHex = hex.replace('#', '');
    const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
    const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
    const b = parseInt(cleanHex.substring(4, 6), 16) / 255;

    const sRGB = [r, g, b].map(val => {
        return val <= 0.03928
            ? val / 12.92
            : Math.pow((val + 0.055) / 1.055, 2.4);
    });

    return 0.2126 * sRGB[0] + 0.7152 * sRGB[1] + 0.0722 * sRGB[2];
}

/**
 * Calculates WCAG contrast ratio between foreground and background.
 * @param {string} fgHex
 * @param {string} bgHex
 * @returns {number}
 */
export function getContrastRatio(fgHex, bgHex) {
    const lum1 = getRelativeLuminance(fgHex);
    const lum2 = getRelativeLuminance(bgHex);
    const brightest = Math.max(lum1, lum2);
    const darkest = Math.min(lum1, lum2);
    return (brightest + 0.05) / (darkest + 0.05);
}

describe('Design Tokens Contrast Verification (WCAG AA >= 4.5:1)', () => {
    describe('Dark Theme Token Pairs', () => {
        const darkSurfaces = {
            frame: '#121826',
            sheet: '#161E31',
            card: '#1C2640',
        };

        it('ensures text-ink (#F2F5FB) has >= 4.5:1 contrast on all dark surfaces', () => {
            const ink = '#F2F5FB';
            expect(getContrastRatio(ink, darkSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(ink, darkSurfaces.card)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(ink, darkSurfaces.frame)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures text-muted (#9AA7C0) has >= 4.5:1 contrast on dark sheet and card', () => {
            const muted = '#9AA7C0';
            const sheetRatio = getContrastRatio(muted, darkSurfaces.sheet);
            const cardRatio = getContrastRatio(muted, darkSurfaces.card);
            expect(sheetRatio).toBeGreaterThanOrEqual(4.5);
            expect(cardRatio).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures blue-text-on-dark (#A9C2FF) has >= 4.5:1 contrast on dark sheet and card', () => {
            const blueText = '#A9C2FF';
            expect(getContrastRatio(blueText, darkSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(blueText, darkSurfaces.card)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures coral-text-dark (#FF9F93) has >= 4.5:1 contrast on dark sheet and card', () => {
            const coralText = '#FF9F93';
            expect(getContrastRatio(coralText, darkSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(coralText, darkSurfaces.card)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures neutral pill text (#C7D0E4) on neutral pill bg (#263352) has >= 4.5:1 contrast', () => {
            const ratio = getContrastRatio('#C7D0E4', '#263352');
            expect(ratio).toBeGreaterThanOrEqual(4.5);
        });
    });

    describe('Light Theme Token Pairs', () => {
        const lightSurfaces = {
            sheet: '#FFFFFF',
            card: '#FFFFFF',
            hover: '#F5F8FF',
        };

        it('ensures text-ink (#121826) has >= 4.5:1 contrast on light sheet', () => {
            const ink = '#121826';
            expect(getContrastRatio(ink, lightSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(ink, lightSurfaces.hover)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures text-muted (#5B667D) has >= 4.5:1 contrast on light sheet', () => {
            const muted = '#5B667D';
            expect(getContrastRatio(muted, lightSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures brand-blue-dark (#1F4FD6) has >= 4.5:1 contrast on light sheet and light blue pill bg', () => {
            const blueDark = '#1F4FD6';
            expect(getContrastRatio(blueDark, lightSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(blueDark, '#E6EEFF')).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures coral-text-light (#B3321F) has >= 4.5:1 contrast on light sheet and coral pill bg', () => {
            const coralText = '#B3321F';
            expect(getContrastRatio(coralText, lightSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(coralText, '#FFE8E4')).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures neutral pill text (#39445C) on neutral pill bg (#EEF1F7) has >= 4.5:1 contrast', () => {
            expect(getContrastRatio('#39445C', '#EEF1F7')).toBeGreaterThanOrEqual(4.5);
        });
    });
});
