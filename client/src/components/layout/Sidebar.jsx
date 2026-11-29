import React, { useEffect } from 'react';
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
    Globe,
    Smartphone,
    BarChart3,
    LogOut,
    Settings,
} from 'lucide-react';

import useAuthStore from '../../store/authStore';
import useActiveOrg from '../../hooks/useActiveOrg';
import useCommunicationStore from '../../store/communicationStore';
import { initSocket } from '../../lib/socket';
import { useTheme } from '../../context/themeContextDef';
import WorkspaceSwitcher from './WorkspaceSwitcher';

export const Sidebar = ({ onClose }) => {
    const location = useLocation();
    const { logout, token } = useAuthStore();
    const { hasRole } = useActiveOrg();
    const { isDark } = useTheme();

    const { addMessage, unreadCounts, fetchChannels, fetchConversations } = useCommunicationStore();

    useEffect(() => {
        if (token) {
            const socket = initSocket(token);

            // Rehydrate immediately so we join the real time rooms globally
            fetchChannels();
            fetchConversations();

            const handleMsg = (msg) => {
                addMessage(msg);
            };
            socket.on('new_channel_message', handleMsg);
            socket.on('new_direct_message', handleMsg);
            return () => {
                socket.off('new_channel_message', handleMsg);
                socket.off('new_direct_message', handleMsg);
            };
        }
    }, [token, fetchChannels, fetchConversations, addMessage]);

    const totalUnread = Object.values(unreadCounts || {}).reduce((a, b) => a + b, 0);

    const primaryNavItems = [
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

    const projectItems = [
        { id: 'p1', name: 'Website revamp', path: '/workflows', icon: Globe },
        { id: 'p2', name: 'Mobile app', path: '/workflows', icon: Smartphone },
        { id: 'p3', name: 'Ops and finance', path: '/workflows', icon: BarChart3 },
    ];

    const filteredPrimaryNav = primaryNavItems.filter((item) => {
        if (!item.roles) return true;
        return hasRole(...item.roles);
    });

    return (
        <aside className="w-[232px] shrink-0 bg-frame border-r border-line/30 flex flex-col h-full text-frame-text select-none overflow-hidden">
            {/* Top Logo Bar */}
            <div className="px-4 pt-4 pb-3 flex items-center justify-between">
                <Link to="/" onClick={onClose} className="flex items-center gap-2.5 group">
                    {/* 28px blue rounded square with white tick swoosh */}
                    <div className="w-7 h-7 rounded-[8px] bg-brand flex items-center justify-center shrink-0 shadow-sm transition-transform duration-hover group-hover:scale-105">
                        <svg
                            className="w-4 h-4 text-white"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <polyline points="20 6 9 17 4 12" />
                        </svg>
                    </div>
                    {/* Wordmark: Veri (white) + flow (#8FB0FF) */}
                    <div className="flex items-baseline tracking-[-0.02em] text-[20px] font-bold select-none leading-none">
                        <span className="text-white">Veri</span>
                        <span className="text-brand-tint">flow</span>
                    </div>
                </Link>
            </div>

            {/* Linear-style workspace switcher */}
            <WorkspaceSwitcher />

            {/* Scrollable Navigation Area */}
            <div className="flex-1 overflow-y-auto px-3 space-y-4 py-2">
                {/* Primary Nav */}
                <nav className="space-y-1">
                    {filteredPrimaryNav.map((item) => {
                        const IconComponent = item.icon;
                        const isActive = item.exact
                            ? location.pathname === item.path
                            : location.pathname.startsWith(item.path) && (item.path !== '/' || location.pathname === '/');

                        // Active state: solid blue pill in dark, solid white pill in light
                        const activeClasses = isDark
                            ? 'bg-brand text-white font-semibold shadow-sm'
                            : 'bg-white text-frame font-bold shadow-sm';

                        const inactiveClasses = 'text-frame-muted hover:text-white hover:bg-white/5';

                        return (
                            <Link
                                key={item.id}
                                to={item.path}
                                onClick={onClose}
                                className={`
                                    flex items-center justify-between px-3 py-2 rounded-controls
                                    text-body font-medium transition-all duration-hover ease-veriflow group
                                    ${isActive ? activeClasses : inactiveClasses}
                                `}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <IconComponent
                                        className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                                            isActive
                                                ? (isDark ? 'text-white' : 'text-frame')
                                                : 'text-frame-muted group-hover:text-white'
                                        }`}
                                        strokeWidth={1.75}
                                    />
                                    <span className="truncate">{item.label}</span>
                                </div>

                                {item.badge !== undefined && (
                                    <span
                                        className={`
                                            ml-2 px-1.5 py-0.5 rounded-full text-[11px] font-bold shrink-0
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

                {/* Projects Section */}
                <div className="pt-2">
                    <div className="px-3 pb-1.5 text-label uppercase tracking-label font-bold text-frame-muted">
                        PROJECTS
                    </div>
                    <div className="space-y-0.5">
                        {projectItems.map((project) => {
                            const ProjectIcon = project.icon;
                            return (
                                <Link
                                    key={project.id}
                                    to={project.path}
                                    onClick={onClose}
                                    className="flex items-center gap-2.5 px-3 py-1.5 rounded-controls text-sm text-frame-muted hover:text-white hover:bg-white/5 transition-colors group"
                                >
                                    {/* 16x16 rounded 4 illustrated cover tile */}
                                    <span className="w-4 h-4 rounded-[4px] bg-brand/20 border border-brand/40 flex items-center justify-center shrink-0 group-hover:border-brand/70 transition-colors">
                                        <ProjectIcon className="w-2.5 h-2.5 text-brand-tint" strokeWidth={2} />
                                    </span>
                                    <span className="truncate">{project.name}</span>
                                </Link>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Sidebar Footer */}
            <div className="p-3 border-t border-line/30 space-y-1 mt-auto">
                <Link
                    to="/settings"
                    onClick={onClose}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-controls text-sm text-frame-muted hover:text-white hover:bg-white/5 transition-colors w-full"
                >
                    <Settings className="w-[18px] h-[18px] text-frame-muted shrink-0" strokeWidth={1.75} />
                    <span className="font-medium">Settings</span>
                </Link>

                <button
                    type="button"
                    onClick={logout}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-controls text-sm text-frame-muted hover:text-coral hover:bg-pill-coral-bg transition-colors w-full text-left"
                >
                    <LogOut className="w-[18px] h-[18px] text-frame-muted shrink-0" strokeWidth={1.75} />
                    <span className="font-medium">Logout</span>
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
