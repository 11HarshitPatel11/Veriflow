import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    LayoutGrid,
    Inbox,
    CheckCircle2,
    Layers,
    ShieldCheck,
    AlertTriangle,
    MessageSquare,
    Calendar,
    ClipboardList,
} from 'lucide-react';
import { useTheme } from '../../context/themeContextDef';
import useActiveOrg from '../../hooks/useActiveOrg';
import useCommunicationStore from '../../store/communicationStore';

export const MobileNav = () => {
    const location = useLocation();
    const { isDark } = useTheme();
    const { hasRole } = useActiveOrg();
    const { unreadCounts } = useCommunicationStore();

    const totalUnread = Object.values(unreadCounts || {}).reduce((a, b) => a + b, 0);

    const navItems = [
        { id: 'overview', label: 'Overview', path: '/', icon: LayoutGrid, exact: true },
        { id: 'inbox', label: 'Inbox', path: '/communication', icon: Inbox, badge: totalUnread || 4 },
        { id: 'tasks', label: 'My tasks', path: '/workflows', icon: CheckCircle2 },
        { id: 'projects', label: 'Projects', path: '/workflows', icon: Layers },
        { id: 'approvals', label: 'Approvals', path: '/workflows', icon: ShieldCheck, badge: 2 },
        { id: 'incidents', label: 'Incidents', path: '/workflows', icon: AlertTriangle },
        { id: 'chat', label: 'Chat', path: '/communication', icon: MessageSquare },
        { id: 'calendar', label: 'Calendar', path: '/calendar', icon: Calendar },
        { id: 'audit', label: 'Audit', path: '/audit', icon: ClipboardList, roles: ['ADMIN', 'HR'] },
    ];

    const filtered = navItems.filter((item) => {
        if (!item.roles) return true;
        return hasRole(...item.roles);
    });

    return (
        <nav
            aria-label="Mobile navigation"
            className="lg:hidden flex items-center gap-2 px-3 py-2 bg-frame border-b border-line/30 overflow-x-auto no-scrollbar shrink-0 select-none z-10"
        >
            {filtered.map((item) => {
                const IconComponent = item.icon;
                const isActive = item.exact
                    ? location.pathname === item.path
                    : location.pathname.startsWith(item.path) && (item.path !== '/' || location.pathname === '/');

                return (
                    <Link
                        key={item.id}
                        to={item.path}
                        className={`
                            min-h-[44px] px-3.5 rounded-full flex items-center gap-2 shrink-0
                            text-xs font-semibold transition-all duration-hover ease-veriflow active:scale-97
                            ${
                                isActive
                                    ? isDark
                                        ? 'bg-brand text-white shadow-sm'
                                        : 'bg-white text-frame shadow-sm'
                                    : 'bg-card/15 text-frame-muted border border-line/40 hover:text-white hover:bg-white/5'
                            }
                        `}
                    >
                        <IconComponent className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        <span>{item.label}</span>
                        {item.badge !== undefined && (
                            <span
                                className={`
                                    ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold
                                    ${
                                        isActive
                                            ? isDark
                                                ? 'bg-white/20 text-white'
                                                : 'bg-frame text-white'
                                            : 'bg-brand text-white'
                                    }
                                `}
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
