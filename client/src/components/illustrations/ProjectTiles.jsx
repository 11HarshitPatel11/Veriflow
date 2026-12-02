import React from 'react';

/**
 * Illustrated Project Cover Tiles (#pc-1, #pc-2, #pc-3) ported directly
 * from docs/design/veriflow-overview-reference.html.
 */
export function ProjectTileWebsite({ className = '' }) {
    return (
        <svg viewBox="0 0 24 24" className={`w-7 h-7 rounded-[7px] shrink-0 ${className}`} aria-hidden="true">
            <rect width="24" height="24" rx="7" fill="#2F6BFF" />
            <rect x="3.500" y="5" width="17" height="14" rx="2.500" fill="#fff" />
            <path d="M3.500 9h17" stroke="#2F6BFF" strokeWidth="1.200" />
            <circle cx="6" cy="7" r=".7" fill="#2F6BFF" />
            <circle cx="8" cy="7" r=".7" fill="#2F6BFF" />
            <rect x="5.500" y="11" width="7" height="6" rx="1" fill="#BFD3FF" />
            <rect x="14" y="11" width="4.500" height="2" rx="1" fill="#2F6BFF" />
            <rect x="14" y="14.500" width="4.500" height="2.500" rx="1" fill="#8FB0FF" />
        </svg>
    );
}

export function ProjectTileMobile({ className = '' }) {
    return (
        <svg viewBox="0 0 24 24" className={`w-7 h-7 rounded-[7px] shrink-0 ${className}`} aria-hidden="true">
            <rect width="24" height="24" rx="7" fill="#1F4FD6" />
            <rect x="7.500" y="3.500" width="9" height="17" rx="2.600" fill="#fff" />
            <rect x="9" y="6" width="6" height="7" rx="1.500" fill="#BFD3FF" />
            <rect x="9" y="14.500" width="6" height="1.500" rx=".75" fill="#2F6BFF" />
            <rect x="9" y="17" width="3.500" height="1.200" rx=".6" fill="#8FB0FF" />
        </svg>
    );
}

export function ProjectTileOps({ className = '' }) {
    return (
        <svg viewBox="0 0 24 24" className={`w-7 h-7 rounded-[7px] shrink-0 ${className}`} aria-hidden="true">
            <rect width="24" height="24" rx="7" fill="#8FB0FF" />
            <rect x="5" y="13" width="3" height="6" rx="1" fill="#121826" />
            <rect x="10.500" y="9.500" width="3" height="9.500" rx="1" fill="#121826" />
            <rect x="16" y="5.500" width="3" height="13.500" rx="1" fill="#121826" />
            <path
                d="M5.500 9l5-3.500 4 2 4.500-3.500"
                stroke="#fff"
                strokeWidth="1.600"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
            />
        </svg>
    );
}

const TILE_MAP = [ProjectTileWebsite, ProjectTileMobile, ProjectTileOps];

export function ProjectTile({ index = 0, className = '' }) {
    const Comp = TILE_MAP[index % TILE_MAP.length];
    return <Comp className={className} />;
}

export default ProjectTile;
