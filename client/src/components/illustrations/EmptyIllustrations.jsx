import React from 'react';

/**
 * Theme-aware inline SVG illustrations (< 3KB each) using Veriflow design tokens.
 * Variants cover: approvals, messages, events, results, 403, 404, and auth split hero.
 */

export function NoApprovalsIllustration({ className = '' }) {
    return (
        <svg viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
            <rect x="24" y="18" width="112" height="84" rx="14" fill="var(--color-card)" stroke="var(--color-line)" strokeWidth="1.5" />
            <circle cx="80" cy="48" r="18" fill="var(--color-pill-blue-bg)" stroke="var(--color-brand)" strokeWidth="1.5" />
            <path d="M72 48.5L77.5 54L89 42.5" stroke="var(--color-brand)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="48" y="75" width="64" height="6" rx="3" fill="var(--color-line)" />
            <rect x="60" y="86" width="40" height="5" rx="2.5" fill="var(--color-hover)" />
        </svg>
    );
}

export function NoMessagesIllustration({ className = '' }) {
    return (
        <svg viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
            <rect x="22" y="24" width="84" height="50" rx="12" fill="var(--color-card)" stroke="var(--color-line)" strokeWidth="1.5" />
            <rect x="34" y="39" width="48" height="6" rx="3" fill="var(--color-line)" />
            <rect x="34" y="51" width="32" height="5" rx="2.5" fill="var(--color-hover)" />
            <rect x="54" y="54" width="84" height="44" rx="12" fill="var(--color-pill-blue-bg)" stroke="var(--color-brand)" strokeWidth="1.5" />
            <circle cx="82" cy="76" r="3" fill="var(--color-brand)" />
            <circle cx="96" cy="76" r="3" fill="var(--color-brand)" />
            <circle cx="110" cy="76" r="3" fill="var(--color-brand)" />
        </svg>
    );
}

export function NoEventsIllustration({ className = '' }) {
    return (
        <svg viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
            <rect x="28" y="22" width="104" height="78" rx="12" fill="var(--color-card)" stroke="var(--color-line)" strokeWidth="1.5" />
            <path d="M28 34C28 27.3726 33.3726 22 40 22H120C126.627 22 132 27.3726 132 34V44H28V34Z" fill="var(--color-hover)" />
            <rect x="50" y="15" width="6" height="14" rx="3" fill="var(--color-brand)" />
            <rect x="104" y="15" width="6" height="14" rx="3" fill="var(--color-brand)" />
            <rect x="42" y="55" width="20" height="14" rx="4" fill="var(--color-hover)" />
            <rect x="70" y="55" width="20" height="14" rx="4" fill="var(--color-pill-blue-bg)" stroke="var(--color-brand)" strokeWidth="1.5" />
            <rect x="98" y="55" width="20" height="14" rx="4" fill="var(--color-hover)" />
            <rect x="42" y="76" width="20" height="14" rx="4" fill="var(--color-hover)" />
            <rect x="70" y="76" width="20" height="14" rx="4" fill="var(--color-hover)" />
            <rect x="98" y="76" width="20" height="14" rx="4" fill="var(--color-hover)" />
        </svg>
    );
}

export function NoResultsIllustration({ className = '' }) {
    return (
        <svg viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
            <rect x="30" y="26" width="84" height="68" rx="12" fill="var(--color-card)" stroke="var(--color-line)" strokeWidth="1.5" />
            <rect x="42" y="42" width="38" height="6" rx="3" fill="var(--color-line)" />
            <rect x="42" y="55" width="28" height="5" rx="2.5" fill="var(--color-hover)" />
            <circle cx="98" cy="64" r="18" fill="var(--color-sheet)" stroke="var(--color-brand)" strokeWidth="2.5" />
            <path d="M111 77L125 91" stroke="var(--color-brand)" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
    );
}

export function Forbidden403Illustration({ className = '' }) {
    return (
        <svg viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
            <path d="M80 18L122 34V62C122 86 104 100 80 106C56 100 38 86 38 62V34L80 18Z" fill="var(--color-card)" stroke="var(--color-coral)" strokeWidth="1.75" />
            <rect x="66" y="56" width="28" height="22" rx="6" fill="var(--color-pill-coral-bg)" stroke="var(--color-coral)" strokeWidth="1.75" />
            <path d="M72 56V49C72 44.5817 75.5817 41 80 41C84.4183 41 88 44.5817 88 49V56" stroke="var(--color-coral)" strokeWidth="2" strokeLinecap="round" />
            <circle cx="80" cy="67" r="2.5" fill="var(--color-coral)" />
        </svg>
    );
}

export function NotFound404Illustration({ className = '' }) {
    return (
        <svg viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
            <rect x="20" y="24" width="120" height="72" rx="14" fill="var(--color-card)" stroke="var(--color-line)" strokeWidth="1.5" />
            <circle cx="54" cy="60" r="14" fill="var(--color-pill-blue-bg)" stroke="var(--color-brand)" strokeWidth="1.5" />
            <circle cx="106" cy="60" r="14" fill="var(--color-pill-coral-bg)" stroke="var(--color-coral)" strokeWidth="1.5" />
            <path d="M68 60H74M86 60H92" stroke="var(--color-muted)" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 3" />
            <path d="M101 55L111 65M111 55L101 65" stroke="var(--color-coral)" strokeWidth="2" strokeLinecap="round" />
        </svg>
    );
}

/**
 * Bespoke Veriflow "Verify & Flow" split-screen illustration for auth & onboarding navy panel.
 */
export function AuthSplitIllustration({ className = '' }) {
    return (
        <svg viewBox="0 0 360 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
            <defs>
                <linearGradient id="vfFlowGrad" x1="36" y1="100" x2="324" y2="100" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#8FB0FF" stopOpacity="0.25" />
                    <stop offset="50%" stopColor="#2A66FF" />
                    <stop offset="100%" stopColor="#8FB0FF" />
                </linearGradient>
            </defs>

            {/* Flow track */}
            <path d="M44 100H148C168 100 172 62 198 62H316" stroke="url(#vfFlowGrad)" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M148 100C168 100 172 138 198 138H316" stroke="#2B3858" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" />

            {/* Left Node: Request Submitted */}
            <rect x="20" y="72" width="76" height="56" rx="12" fill="#1C2640" stroke="#2B3858" strokeWidth="1.5" />
            <circle cx="42" cy="92" r="8" fill="#2A66FF" fillOpacity="0.25" />
            <circle cx="42" cy="92" r="3.5" fill="#8FB0FF" />
            <rect x="56" y="89" width="28" height="5" rx="2.5" fill="#F2F5FB" fillOpacity="0.8" />
            <rect x="32" y="108" width="52" height="5" rx="2.5" fill="#9AA7C0" fillOpacity="0.45" />

            {/* Center Verification Gate */}
            <circle cx="152" cy="100" r="24" fill="#2A66FF" />
            <circle cx="152" cy="100" r="31" stroke="#8FB0FF" strokeOpacity="0.3" strokeWidth="1.5" />
            <path d="M142 100.5L149 107.5L163 93.5" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

            {/* Top Approved Lane Card */}
            <rect x="202" y="34" width="136" height="54" rx="12" fill="#1C2640" stroke="#2A66FF" strokeOpacity="0.6" strokeWidth="1.5" />
            <rect x="216" y="48" width="44" height="14" rx="7" fill="#2A66FF" fillOpacity="0.24" />
            <rect x="224" y="53" width="28" height="4" rx="2" fill="#A9C2FF" />
            <rect x="216" y="70" width="96" height="5" rx="2.5" fill="#F2F5FB" fillOpacity="0.75" />

            {/* Bottom Incident Gate Card */}
            <rect x="202" y="112" width="136" height="54" rx="12" fill="#161E31" stroke="#2B3858" strokeWidth="1.5" />
            <circle cx="222" cy="139" r="6" fill="#FF7A6B" fillOpacity="0.22" />
            <circle cx="222" cy="139" r="3" fill="#FF7A6B" />
            <rect x="236" y="132" width="72" height="5" rx="2.5" fill="#9AA7C0" fillOpacity="0.65" />
            <rect x="236" y="143" width="48" height="4" rx="2" fill="#9AA7C0" fillOpacity="0.35" />
        </svg>
    );
}

export function EmptyIllustrationByVariant({ variant = 'default', className = '' }) {
    switch (variant) {
        case 'approvals':
            return <NoApprovalsIllustration className={className} />;
        case 'messages':
            return <NoMessagesIllustration className={className} />;
        case 'events':
            return <NoEventsIllustration className={className} />;
        case '403':
            return <Forbidden403Illustration className={className} />;
        case '404':
            return <NotFound404Illustration className={className} />;
        case 'results':
        default:
            return <NoResultsIllustration className={className} />;
    }
}
