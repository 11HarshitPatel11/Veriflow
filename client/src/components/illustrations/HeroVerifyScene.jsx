import React, { useId } from 'react';
import { useReducedMotion } from 'framer-motion';
import { IllustratedAvatar2, IllustratedAvatar3, IllustratedAvatar4 } from '../ui/Avatar';

/**
 * Hero verify-and-flow illustration SVG (.scene) ported directly from
 * docs/design/veriflow-overview-reference.html.
 */
export function HeroVerifyScene({ className = '' }) {
    const uid = useId();
    const shadowId = `hero-sh-${uid}`;
    const shouldReduceMotion = useReducedMotion();

    return (
        <svg
            className={`absolute right-[6px] top-[14px] w-[268px] h-[187px] pointer-events-none max-[860px]:opacity-35 max-[860px]:right-[-90px] ${className}`}
            viewBox="0 0 330 230"
            fill="none"
            aria-hidden="true"
        >
            <defs>
                <filter id={shadowId} x="-20%" y="-20%" width="140%" height="150%">
                    <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#0B1B5C" floodOpacity=".35" />
                </filter>
            </defs>

            <rect x="58" y="18" width="256" height="196" rx="20" fill="#fff" fillOpacity=".14" stroke="#fff" strokeOpacity=".35" />

            <g filter={`url(#${shadowId})`}>
                <rect x="76" y="34" width="176" height="38" rx="11" fill="#fff" />
                <g transform="translate(86, 42)">
                    <IllustratedAvatar4 width={22} height={22} />
                </g>
                <rect x="116" y="44" width="84" height="6.500" rx="3.200" fill="#121826" fillOpacity=".85" />
                <rect x="116" y="56" width="56" height="5" rx="2.500" fill="#9AA7C0" fillOpacity=".75" />
                <circle cx="236" cy="53" r="8" fill="#2F6BFF" />
                <path d="m232 53 3 3 5-5.500" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

                <rect x="76" y="82" width="176" height="38" rx="11" fill="#fff" />
                <g transform="translate(86, 90)">
                    <IllustratedAvatar2 width={22} height={22} />
                </g>
                <rect x="116" y="92" width="64" height="6.500" rx="3.200" fill="#121826" fillOpacity=".85" />
                <rect x="116" y="104" width="70" height="5" rx="2.500" fill="#9AA7C0" fillOpacity=".75" />
                <circle cx="236" cy="101" r="8" fill="#2F6BFF" />
                <path d="m232 101 3 3 5-5.500" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

                <rect x="76" y="130" width="176" height="38" rx="11" fill="#fff" />
                <g transform="translate(86, 138)">
                    <IllustratedAvatar3 width={22} height={22} />
                </g>
                <rect x="116" y="140" width="92" height="6.500" rx="3.200" fill="#121826" fillOpacity=".85" />
                <rect x="116" y="152" width="48" height="5" rx="2.500" fill="#9AA7C0" fillOpacity=".75" />
                <circle cx="236" cy="149" r="8" stroke="#9AA7C0" strokeWidth="1.600" strokeDasharray="3 2.500" />
            </g>

            <path
                d="M66 53V149"
                stroke="#fff"
                strokeOpacity=".7"
                strokeWidth="2"
                strokeDasharray="5 5"
                strokeLinecap="round"
                className="vf-chain"
            />

            <g filter={`url(#${shadowId})`}>
                <rect x="170" y="176" width="124" height="34" rx="17" fill="#121826" />
                <circle cx="189" cy="193" r="10" fill="#2F6BFF" />
                <path d="m184 193.500 3.500 3.500 6.500-7" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
                <rect x="206" y="188" width="72" height="6.500" rx="3.200" fill="#fff" />
                <rect x="206" y="198" width="44" height="4" rx="2" fill="#8FB0FF" />
            </g>

            <circle className="vf-pulse" cx="189" cy="193" r="10" stroke="#8FB0FF" strokeWidth="2" />

            {!shouldReduceMotion && (
                <circle r="3.500" fill="#fff">
                    <animateMotion dur="3.500s" repeatCount="indefinite" path="M66 53V149" />
                </circle>
            )}
        </svg>
    );
}

export default HeroVerifyScene;
