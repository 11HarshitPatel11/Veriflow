import React from 'react';

/**
 * Shared Veriflow App Shell frame implementing the exact reference grid geometry:
 * - Desktop (> 860px): 232px navy sidebar + main column with 12px outer frame margin and 20px rounded sheet
 * - Tablet (<= 1100px): sheet padding 32px 24px
 * - Mobile (<= 860px): single column, hidden sidebar, scrolling pill nav, sheet rounded-t-[20px]
 *
 * Used identically by both /dev/design/overview and the authenticated production Layout.
 */
export function AppShellLayout({
    sidebar,
    topbar,
    mobileNav,
    children,
    testId,
    mainAs = 'main',
}) {
    const SheetTag = mainAs;

    return (
        <div
            data-testid={testId}
            className="grid grid-cols-[232px_minmax(0,1fr)] max-[860px]:grid-cols-[minmax(0,1fr)] min-h-screen min-[861px]:min-h-[1040px] bg-frame text-ink font-sans text-[14px] leading-[1.45] antialiased"
        >
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-btn focus:bg-brand focus:text-white focus:font-semibold"
            >
                Skip to content
            </a>
            {sidebar}

            <div className="flex flex-col min-w-0 pr-[12px] pb-[12px] max-[860px]:p-0">
                {topbar}
                {mobileNav}

                <SheetTag
                    id="main-content"
                    tabIndex={-1}
                    className="bg-sheet border border-line rounded-sheet pt-[36px] px-[40px] pb-[44px] flex flex-col gap-[28px] flex-1 max-[1100px]:py-[32px] max-[1100px]:px-[24px] max-[860px]:rounded-t-[20px] max-[860px]:rounded-b-none max-[860px]:pt-[24px] max-[860px]:px-[16px] max-[860px]:pb-[32px] min-w-0 outline-none"
                >
                    {children}
                </SheetTag>
            </div>
        </div>
    );
}

export default AppShellLayout;
