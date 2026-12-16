import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
    LayoutDashboard,
    Inbox,
    BookMarked,
    CheckCircle2,
    SquareKanban,
    FolderKanban,
    Plus,
    ShieldCheck,
    Calendar,
    ClipboardList,
    Users,
    Settings,
    LogOut,
} from 'lucide-react';

import api from '../../services/api';
import useAuthStore from '../../store/authStore';
import useActiveOrg from '../../hooks/useActiveOrg';
import useCommunicationStore from '../../store/communicationStore';
import { initSocket } from '../../lib/socket';
import { useProjectsQuery } from '../../services/tasks.api';
import { VeriflowLogo } from '../illustrations/VeriflowLogo';
import { ProjectTile } from '../illustrations/ProjectTiles';
import WorkspaceSwitcher from './WorkspaceSwitcher';

let lastCommBootstrapKey = null;

export const Sidebar = () => {
    const location = useLocation();
    const { logout, token } = useAuthStore();
    const { hasRole, orgId } = useActiveOrg();
    const { addMessage, unreadCounts, fetchChannels, fetchConversations } = useCommunicationStore();
    const { data: realProjects = [] } = useProjectsQuery('active');
    const { data: notifications = [] } = useQuery({
        queryKey: ['notifications', orgId],
        queryFn: async () => {
            const { data } = await api.get('/notifications');
            return Array.isArray(data) ? data : data?.notifications || [];
        },
        enabled: Boolean(token && orgId),
        staleTime: 30_000,
    });

    useEffect(() => {
        if (token) {
            const socket = initSocket(token);
            const bootstrapKey = `${token}:${orgId || ''}`;
            if (lastCommBootstrapKey !== bootstrapKey) {
                lastCommBootstrapKey = bootstrapKey;
                fetchChannels();
                fetchConversations();
            }

            const handleMsg = (msg) => addMessage(msg);
            socket.on('new_channel_message', handleMsg);
            socket.on('new_direct_message', handleMsg);
            return () => {
                socket.off('new_channel_message', handleMsg);
                socket.off('new_direct_message', handleMsg);
            };
        }
    }, [token, orgId, fetchChannels, fetchConversations, addMessage]);

    const totalUnread = Object.values(unreadCounts || {}).reduce((a, b) => a + b, 0);
    const unreadTaskNotifs = (notifications || []).filter(
        (n) => !n.isRead && typeof n.link === 'string' && n.link.startsWith('/projects/')
    ).length;

    const primaryNavItems = [
        { id: 'overview', label: 'Overview', path: '/', icon: LayoutDashboard, exact: true },
        { id: 'inbox', label: 'Inbox', path: '/communication', icon: Inbox, badge: totalUnread > 0 ? totalUnread : undefined },
        { id: 'decisions', label: 'Decisions', path: '/decisions', icon: BookMarked },
        { id: 'projects', label: 'Projects', path: '/projects', icon: FolderKanban, matchPrefix: '/projects', excludePath: '/projects/new', badge: unreadTaskNotifs > 0 ? unreadTaskNotifs : undefined },
        { id: 'workflows', label: 'Workflows', path: '/workflows', icon: SquareKanban, matchPrefix: '/workflows', excludePath: '/workflows/create' },
        { id: 'create', label: 'New workflow', path: '/workflows/create', icon: CheckCircle2, exact: true },
        { id: 'calendar', label: 'Calendar', path: '/calendar', icon: Calendar },
        { id: 'members', label: 'Members', path: '/members', icon: Users, roles: ['ADMIN', 'HR'] },
        { id: 'audit', label: 'Audit', path: '/audit', icon: ClipboardList, roles: ['ADMIN', 'HR'] },
        { id: 'roles', label: 'Roles', path: '/roles', icon: ShieldCheck, roles: ['ADMIN'] },
        { id: 'settings', label: 'Settings', path: '/settings', icon: Settings },
    ];

    const filteredNav = primaryNavItems.filter((item) => !item.roles || hasRole(...item.roles));

    return (
        <aside className="py-[22px] px-[14px] flex flex-col gap-[26px] text-frame-muted max-[860px]:hidden select-none">
            <div className="px-[8px]">
                <Link to="/" className="inline-flex no-underline">
                    <VeriflowLogo />
                </Link>
            </div>

            <WorkspaceSwitcher />

            <nav aria-label="Primary" className="flex flex-col gap-[2px]">
                {filteredNav.map((item) => {
                    const NavIcon = item.icon;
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
                                flex items-center gap-[12px] h-[40px] px-[12px] rounded-control no-underline
                                transition-[background,color,transform] duration-hover ease-veriflow active:scale-[0.98]
                                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame
                                ${isActive
                                    ? 'bg-nav-active-pill text-nav-active-text font-bold'
                                    : 'text-frame-muted font-medium hover:bg-navy-2 hover:text-white'
                                }
                            `}
                        >
                            <NavIcon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            <span className="truncate">{item.label}</span>
                            {item.badge !== undefined && (
                                <em
                                    className={`ml-auto not-italic text-[12px] font-bold min-w-[20px] h-[20px] rounded-control grid place-items-center px-[6px] ${
                                        isActive ? 'bg-frame text-white' : 'bg-brand text-white'
                                    }`}
                                >
                                    {item.badge}
                                </em>
                            )}
                        </Link>
                    );
                })}
            </nav>

            <div>
                <div className="flex items-center justify-between px-[12px] pb-[8px]">
                    <span className="text-[11px] font-bold tracking-[0.12em] uppercase text-frame-label">
                        Projects
                    </span>
                    {hasRole('ADMIN', 'MANAGER') && (
                        <Link
                            to="/projects/new"
                            className="text-[11px] font-bold text-brand-tint hover:text-white no-underline inline-flex items-center gap-0.5"
                        >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            New project
                        </Link>
                    )}
                </div>
                <nav aria-label="Projects" className="flex flex-col gap-[2px]">
                    {realProjects.slice(0, 5).map((proj, idx) => (
                        <Link
                            key={proj._id}
                            to={`/projects/${proj._id}`}
                            className="flex items-center gap-[10px] h-[40px] px-[12px] rounded-control text-frame-muted no-underline font-medium hover:bg-navy-2 hover:text-white active:scale-[0.98] transition-[background,color,transform] duration-hover ease-veriflow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame"
                        >
                            <ProjectTile index={idx % 3} />
                            <span className="truncate flex-1">{proj.name}</span>
                            <span className="text-[10px] font-mono font-bold px-1.5 py-[1px] rounded-chip bg-navy-2 border border-navy-line text-frame-muted shrink-0">
                                {proj.key}
                            </span>
                        </Link>
                    ))}
                </nav>
            </div>

            <div className="mt-auto pt-2">
                <button
                    type="button"
                    onClick={logout}
                    className="w-full flex items-center gap-[12px] h-[40px] px-[12px] rounded-control text-frame-muted font-medium hover:bg-pill-coral-bg hover:text-coral transition-colors duration-hover ease-veriflow text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame"
                >
                    <LogOut className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>Logout</span>
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
