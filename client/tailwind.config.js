/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
        "./client/index.html",
        "./client/src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                frame: 'var(--color-frame)',
                sheet: 'var(--color-sheet)',
                card: 'var(--color-card)',
                line: 'var(--color-line)',
                ink: 'var(--color-ink)',
                muted: 'var(--color-muted)',
                hover: 'var(--color-hover)',
                'frame-text': 'var(--color-frame-text)',
                'frame-muted': 'var(--color-frame-muted)',
                'frame-hover': 'var(--color-frame-hover)',
                'radar-bg': 'var(--color-radar-bg)',
                brand: {
                    DEFAULT: 'var(--color-brand)',
                    dark: 'var(--color-brand-dark)',
                    tint: 'var(--color-brand-tint)',
                    'text-dark': 'var(--color-brand-text-dark)',
                },
                coral: {
                    DEFAULT: 'var(--color-coral)',
                    'text-dark': 'var(--color-coral-text-dark)',
                    'text-light': 'var(--color-coral-text-light)',
                },
                pill: {
                    'blue-bg': 'var(--pill-blue-bg)',
                    'blue-text': 'var(--pill-blue-text)',
                    'coral-bg': 'var(--pill-coral-bg)',
                    'coral-text': 'var(--pill-coral-text)',
                    'neutral-bg': 'var(--pill-neutral-bg)',
                    'neutral-text': 'var(--pill-neutral-text)',
                },
            },
            fontFamily: {
                sans: ['"Helvetica Neue"', 'Helvetica', 'Arial', 'sans-serif'],
            },
            fontSize: {
                'display': ['112px', { lineHeight: '112px', letterSpacing: '-0.03em', fontWeight: '800' }],
                'display-mobile': ['84px', { lineHeight: '84px', letterSpacing: '-0.03em', fontWeight: '800' }],
                'title': ['44px', { lineHeight: '48px', letterSpacing: '-0.02em', fontWeight: '700' }],
                'title-mobile': ['34px', { lineHeight: '40px', letterSpacing: '-0.02em', fontWeight: '700' }],
                'hero': ['26px', { lineHeight: '32px', letterSpacing: '-0.015em', fontWeight: '600' }],
                'item': ['15px', { lineHeight: '20px', fontWeight: '600' }],
                'body': ['14px', { lineHeight: '20px', fontWeight: '400' }],
                'meta': ['13px', { lineHeight: '18px', fontWeight: '400' }],
                'eyebrow': ['12px', { lineHeight: '16px', letterSpacing: '0.12em', fontWeight: '700' }],
            },
            borderRadius: {
                'sm': 'var(--radius-sm, 8px)',
                'control': 'var(--radius-control, 10px)',
                'row': 'var(--radius-row, 12px)',
                'card': 'var(--radius-card, 16px)',
                'sheet': 'var(--radius-sheet, 20px)',
            },
            height: {
                'control-sm': 'var(--height-control-sm, 36px)',
                'control-md': 'var(--height-control-md, 40px)',
                'control-lg': 'var(--height-control-lg, 44px)',
            },
            minHeight: {
                'control-sm': 'var(--height-control-sm, 36px)',
                'control-md': 'var(--height-control-md, 40px)',
                'control-lg': 'var(--height-control-lg, 44px)',
            },
            transitionTimingFunction: {
                'veriflow': 'cubic-bezier(0.2, 0.7, 0.2, 1)',
            },
            transitionDuration: {
                'hover': '160ms',
                'toggle': '250ms',
                'entrance': '600ms',
            },
        },
    },
    plugins: [],
}
