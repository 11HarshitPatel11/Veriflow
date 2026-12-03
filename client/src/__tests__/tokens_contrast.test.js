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

export function blendOverHex(fgHex, bgHex, alpha) {
    const f = fgHex.replace('#', '').match(/.{2}/g).map((x) => parseInt(x, 16));
    const b = bgHex.replace('#', '').match(/.{2}/g).map((x) => parseInt(x, 16));
    return (
        '#' +
        f
            .map((v, i) => Math.round(v * alpha + b[i] * (1 - alpha)).toString(16).padStart(2, '0'))
            .join('')
    );
}

describe('Design Tokens Contrast Verification (WCAG AA >= 4.5:1)', () => {
    describe('Dark Theme Token Pairs', () => {
        const darkSurfaces = {
            frame: '#121826',
            sheet: '#161E31',
            card: '#1C2640',
            radar: '#0E1320',
            navy2: '#1C2640',
            heroBtnBg: '#121826',
            heroBtnHover: '#0B101C',
            segBg: '#121826',
            segOn: '#2A66FF',
        };

        it('ensures text-ink (#F2F5FB) has >= 4.5:1 contrast on all dark surfaces', () => {
            const ink = '#F2F5FB';
            expect(getContrastRatio(ink, darkSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(ink, darkSurfaces.card)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(ink, darkSurfaces.frame)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures text-muted (#9AA7C0) has >= 4.5:1 contrast on dark sheet and card', () => {
            const muted = '#9AA7C0';
            expect(getContrastRatio(muted, darkSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(muted, darkSurfaces.card)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures blue-text-on-dark (#A9C2FF) and gate text (#A9C2FF) have >= 4.5:1 contrast on dark sheet and card', () => {
            const blueText = '#A9C2FF';
            expect(getContrastRatio(blueText, darkSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(blueText, darkSurfaces.card)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures over-capacity text (#FF9F93) has >= 4.5:1 contrast on dark sheet and card', () => {
            const over = '#FF9F93';
            expect(getContrastRatio(over, darkSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(over, darkSurfaces.card)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures neutral pill text (#C7D0E4) on neutral pill bg (#263352) has >= 4.5:1 contrast', () => {
            expect(getContrastRatio('#C7D0E4', '#263352')).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures hero CTA button text (#FFFFFF) has >= 4.5:1 contrast on dark hero-btn bg (#121826 / #0B101C)', () => {
            expect(getContrastRatio('#FFFFFF', darkSurfaces.heroBtnBg)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio('#FFFFFF', darkSurfaces.heroBtnHover)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures sidebar/chrome frame colors (#AEB8CF, #8793AD, #FFFFFF) have >= 4.5:1 contrast on navy frame (#121826 / #1C2640)', () => {
            expect(getContrastRatio('#AEB8CF', darkSurfaces.frame)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio('#8793AD', darkSurfaces.frame)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio('#FFFFFF', darkSurfaces.navy2)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures segmented control text and brand #2A66FF have >= 4.5:1 contrast (~4.73:1)', () => {
            expect(getContrastRatio('#9AA7C0', darkSurfaces.segBg)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio('#FFFFFF', darkSurfaces.segOn)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures radar island text (#FFFFFF, #AEB8CF) has >= 4.5:1 contrast on radar bg (#0E1320)', () => {
            expect(getContrastRatio('#FFFFFF', darkSurfaces.radar)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio('#AEB8CF', darkSurfaces.radar)).toBeGreaterThanOrEqual(4.5);
        });
    });

    describe('Light Theme Token Pairs', () => {
        const lightSurfaces = {
            sheet: '#FFFFFF',
            card: '#FFFFFF',
            hover: '#F5F8FF',
            radar: '#121826',
            heroBtnBg: '#FFFFFF',
            heroBtnHover: '#EAF0FF',
            segBg: '#EEF2FA',
            segOn: '#121826',
            btnHoverBg: '#F5F8FF',
        };

        it('ensures text-ink (#121826) has >= 4.5:1 contrast on light sheet', () => {
            const ink = '#121826';
            expect(getContrastRatio(ink, lightSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(ink, lightSurfaces.hover)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures text-muted (#5B667D) has >= 4.5:1 contrast on light sheet and segmented bg', () => {
            const muted = '#5B667D';
            expect(getContrastRatio(muted, lightSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(muted, lightSurfaces.segBg)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures brand-blue-dark (#1F4FD6), gate text (#1F4FD6), and btn-hover-text (#1F4FD6) have >= 4.5:1 contrast', () => {
            const blueDark = '#1F4FD6';
            expect(getContrastRatio(blueDark, lightSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(blueDark, '#E6EEFF')).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(blueDark, lightSurfaces.btnHoverBg)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures over-capacity / coral-text-light (#B3321F) has >= 4.5:1 contrast on light sheet and coral pill bg', () => {
            const coralText = '#B3321F';
            expect(getContrastRatio(coralText, lightSurfaces.sheet)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio(coralText, '#FFE8E4')).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures neutral pill text (#39445C) on neutral pill bg (#EEF1F7) has >= 4.5:1 contrast', () => {
            expect(getContrastRatio('#39445C', '#EEF1F7')).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures hero CTA button text (#121826) has >= 4.5:1 contrast on light hero-btn bg (#FFFFFF / #EAF0FF)', () => {
            expect(getContrastRatio('#121826', lightSurfaces.heroBtnBg)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio('#121826', lightSurfaces.heroBtnHover)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures segmented active text (#FFFFFF) has >= 4.5:1 contrast on active bg (#121826)', () => {
            expect(getContrastRatio('#FFFFFF', lightSurfaces.segOn)).toBeGreaterThanOrEqual(4.5);
        });

        it('ensures light radar island text (#FFFFFF, #AEB8CF) and active nav (#121826 on #FFFFFF) have >= 4.5:1 contrast', () => {
            expect(getContrastRatio('#FFFFFF', lightSurfaces.radar)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio('#AEB8CF', lightSurfaces.radar)).toBeGreaterThanOrEqual(4.5);
            expect(getContrastRatio('#121826', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
        });
    });

    describe('Calendar Event Colors & Filled Badges (Both Themes)', () => {
        it('ensures all Calendar event fills and filled badges pass >= 4.5:1 in Dark Theme', () => {
            const darkPairs = [
                ['Calendar Meeting (#FFFFFF on #2A66FF)', '#FFFFFF', '#2A66FF'],
                ['Calendar Deadline / Solid Coral (#121826 on #FF7A6B)', '#121826', '#FF7A6B'],
                ['Calendar Holiday/Training / Pill Approval (#A9C2FF on dark pill blue over #1C2640)', '#A9C2FF', blendOverHex('#2F6BFF', '#1C2640', 0.22)],
                ['Calendar Leave/Interview (#F2F5FB on #263352)', '#F2F5FB', '#263352'],
                ['Pill Blocked (#FF9F93 on dark pill coral over #1C2640)', '#FF9F93', blendOverHex('#FF7A6B', '#1C2640', 0.18)],
                ['Pill Neutral (#C7D0E4 on #263352)', '#C7D0E4', '#263352'],
            ];
            for (const [label, fg, bg] of darkPairs) {
                const ratio = getContrastRatio(fg, bg);
                expect(ratio, `${label} measured ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
            }
        });

        it('ensures all Calendar event fills and filled badges pass >= 4.5:1 in Light Theme', () => {
            const lightPairs = [
                ['Calendar Meeting (#FFFFFF on #2A66FF)', '#FFFFFF', '#2A66FF'],
                ['Calendar Deadline / Solid Coral (#121826 on #FF7A6B)', '#121826', '#FF7A6B'],
                ['Calendar Holiday/Training / Pill Approval (#1F4FD6 on #E6EEFF)', '#1F4FD6', '#E6EEFF'],
                ['Calendar Leave/Interview (#121826 on #EEF1F7)', '#121826', '#EEF1F7'],
                ['Pill Blocked (#B3321F on #FFE8E4)', '#B3321F', '#FFE8E4'],
                ['Pill Neutral (#39445C on #EEF1F7)', '#39445C', '#EEF1F7'],
            ];
            for (const [label, fg, bg] of lightPairs) {
                const ratio = getContrastRatio(fg, bg);
                expect(ratio, `${label} measured ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
            }
        });
    });
});
