import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import useActiveOrg from '../../hooks/useActiveOrg';
import useCommunicationStore from '../../store/communicationStore';

/**
 * Mobile horizontal scrolling pill nav matching `.mnav` in
 * docs/design/veriflow-overview-reference.html (max-width: 860px).
 */
export const MobileNav = () => {
    const location = useLocation();
    const { hasRole } = useActiveOrg();
    const { unreadCounts } = useCommunicationStore();

    const totalUnread = Object.values(unreadCounts || {}).reduce((a, b) => a + b, 0);

    const navItems = [
        { id: 'overview', label: 'Overview', path: '/', exact: true },
        { id: 'inbox', label: 'Inbox', path: '/communication', badge: totalUnread > 0 ? totalUnread : undefined },
        { id: 'workflows', label: 'Workflows', path: '/workflows', matchPrefix: '/workflows', excludePath: '/workflows/create' },
        { id: 'create', label: 'New', path: '/workflows/create', exact: true },
        { id: 'calendar', label: 'Calendar', path: '/calendar' },
        { id: 'members', label: 'Members', path: '/members', roles: ['ADMIN', 'HR'] },
        { id: 'audit', label: 'Audit', path: '/audit', roles: ['ADMIN', 'HR'] },
        { id: 'settings', label: 'Settings', path: '/settings' },
    ];

    const filtered = navItems.filter((item) => !item.roles || hasRole(...item.roles));

    return (
        <nav
            aria-label="Mobile navigation"
            className="hidden max-[860px]:flex gap-[8px] overflow-x-auto px-[16px] pt-[4px] pb-[14px] no-scrollbar select-none"
        >
            {filtered.map((item) => {
                let isActive = false;
                if (item.exact) {
                    isActive = location.pathname === item.path;
                } else if (item.matchPrefix) {
                    isActive =
                        location.pathname.startsWith(item.matchPrefix) &&
                        location.pathname !== item.excludePath;
                } else {
                    isActive = location.pathname.startsWith(item.path);
                }

                return (
                    <Link
                        key={item.id}
                        to={item.path}
                        aria-current={isActive ? 'page' : undefined}
                        className={`
                            flex-none h-[44px] px-[16px] flex items-center gap-2 rounded-[22px]
                            border no-underline font-bold whitespace-nowrap transition-colors duration-hover ease-veriflow
                            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame
                            ${isActive
                                ? 'bg-nav-active-pill border-nav-active-pill text-nav-active-text'
                                : 'border-navy-line text-frame-muted hover:text-white'
                            }
                        `}
                    >
                        <span>{item.label}</span>
                        {item.badge !== undefined && (
                            <span
                                className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    isActive ? 'bg-frame text-white' : 'bg-brand text-white'
                                }`}
                            >
                                {item.badge}
                            </span>
                        )}
                    </Link>
                );
            })}
        </nav>
    );
};

export default MobileNav;
