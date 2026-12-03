import React from 'react';
import VeriflowLogo from '../illustrations/VeriflowLogo';
import { AuthSplitIllustration } from '../illustrations/EmptyIllustrations';
import ThemeToggle from '../ui/ThemeToggle';

/**
 * Split-screen layout for authentication & onboarding flows.
 * Desktop: Navy brand panel (#121826) on the left + themed form surface on the right.
 * Mobile (390px): Compact navy brand header stacked above the form surface.
 */
export function AuthSplitLayout({
    children,
    tagline = 'Verified work, in motion.',
    subtitle = 'Deterministic multi-level approvals, incident response, and immutable audit trails in one workspace.',
    maxWidth = 'max-w-md',
    illustration = null,
}) {
    return (
        <div className="min-h-screen bg-sheet text-ink flex flex-col lg:flex-row">
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-btn focus:bg-brand focus:text-white focus:font-semibold"
            >
                Skip to content
            </a>
            {/* Left Navy Brand Panel */}
            <aside className="bg-frame text-white border-b lg:border-b-0 lg:border-r border-navy-line lg:w-[46%] xl:w-[44%] flex flex-col justify-between p-6 sm:p-10 lg:p-12 shrink-0">
                <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <VeriflowLogo />
                    </div>
                    <div className="lg:hidden">
                        <ThemeToggle />
                    </div>
                </div>

                <div className="my-6 lg:my-0 space-y-6">
                    <div className="space-y-3 max-w-md">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-tint">
                            Veriflow Workspace
                        </p>
                        <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-[-0.025em] leading-[1.12] text-white">
                            {tagline}
                        </h2>
                        <p className="text-sm leading-relaxed text-frame-muted">
                            {subtitle}
                        </p>
                    </div>

                    <div className="hidden sm:flex items-center justify-center rounded-hero bg-navy-2 border border-navy-line p-6 overflow-hidden">
                        {illustration || <AuthSplitIllustration className="w-full max-w-[340px] h-auto" />}
                    </div>
                </div>

                <div className="hidden lg:flex items-center justify-between text-xs text-frame-muted pt-6 border-t border-navy-line">
                    <span>Multi-tenant RBAC · Audit-ready</span>
                    <span>Encrypted sessions</span>
                </div>
            </aside>

            {/* Right Form Surface */}
            <div className="flex-1 bg-sheet text-ink flex flex-col min-h-0">
                <div className="hidden lg:flex items-center justify-end px-8 pt-6">
                    <ThemeToggle />
                </div>

                <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10 outline-none">
                    <div className={`w-full ${maxWidth} space-y-6`}>
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}

export default AuthSplitLayout;
