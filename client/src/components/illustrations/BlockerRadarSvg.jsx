import React from 'react';

/**
 * Blocker Radar visualization SVG ported directly from
 * docs/design/veriflow-overview-reference.html.
 */
export function BlockerRadarSvg({ className = '' }) {
    return (
        <svg
            viewBox="0 0 400 400"
            role="img"
            aria-label="Radar of tasks by due horizon. Three blocked tasks form a chain; the design handoff is the root cause."
            className={`w-full h-auto max-h-[400px] block mx-auto ${className}`}
        >
            <circle cx="200" cy="200" r="175" fill="none" stroke="#2B3858" />
            <circle cx="200" cy="200" r="125" fill="none" stroke="#2B3858" />
            <circle cx="200" cy="200" r="75" fill="none" stroke="#2B3858" />
            <path d="M200 25V375M25 200H375" stroke="#1C2640" />

            <g className="vf-sweep">
                <path d="M200 200V25" stroke="#8FB0FF" strokeWidth="2" strokeOpacity=".8" />
            </g>

            <g fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif" fontSize="10" fontWeight="700" fill="#8793AD" letterSpacing="1.500">
                <text x="206" y="130">TODAY</text>
                <text x="206" y="80">THIS WEEK</text>
                <text x="206" y="30">LATER</text>
            </g>

            <path
                className="vf-chain"
                d="M139 235L313 241L330 91"
                fill="none"
                stroke="#FF7A6B"
                strokeWidth="2"
                strokeDasharray="6 4"
            />

            <circle cx="200" cy="200" r="9" fill="#2A66FF" stroke="#fff" strokeWidth="2" />
            <circle cx="90" cy="330" r="5" fill="#BFD3FF" />
            <circle cx="159" cy="87" r="5" fill="#BFD3FF" />
            <circle cx="40" cy="142" r="5" fill="#BFD3FF" />
            <circle cx="260" cy="150" r="5" fill="#BFD3FF" />

            <circle className="vf-pulse" cx="139" cy="235" r="8" fill="none" stroke="#FF7A6B" strokeWidth="2" />
            <circle cx="139" cy="235" r="8" fill="#FF7A6B" />
            <circle cx="313" cy="241" r="7" fill="#FF7A6B" />
            <circle cx="330" cy="91" r="7" fill="#FF7A6B" />

            <g
                fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
                fontSize="11"
                fontWeight="700"
                fill="#fff"
                stroke="var(--color-radar-bg)"
                strokeWidth="4"
                paintOrder="stroke"
            >
                <text x="139" y="264" textAnchor="middle">TF-139 Design handoff</text>
                <text x="313" y="266" textAnchor="middle">TF-141 Auth API</text>
                <text x="326" y="72" textAnchor="middle">TF-142 Login UI</text>
            </g>

            <text
                x="139"
                y="279"
                textAnchor="middle"
                fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
                fontSize="11"
                fontWeight="700"
                fill="#FF7A6B"
                stroke="var(--color-radar-bg)"
                strokeWidth="4"
                paintOrder="stroke"
            >
                Root cause · Karan
            </text>
        </svg>
    );
}

export default BlockerRadarSvg;
