import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    LayoutDashboard,
    Inbox,
    CheckCircle2,
    SquareKanban,
    ShieldCheck,
    Calendar,
    ClipboardList,
    Users,
    Settings,
    LogOut,
} from 'lucide-react';

import useAuthStore from '../../store/authStore';
import useActiveOrg from '../../hooks/useActiveOrg';
import useCommunicationStore from '../../store/communicationStore';
import { initSocket } from '../../lib/socket';
import { VeriflowLogo } from '../illustrations/VeriflowLogo';
import { ProjectTile } from '../illustrations/ProjectTiles';
import WorkspaceSwitcher from './WorkspaceSwitcher';

const PROJECT_TILES = [
    { id: 'p1', label: 'Website revamp', path: '/workflows', tileIndex: 0 },
    { id: 'p2', label: 'Mobile app', path: '/workflows', tileIndex: 1 },
    { id: 'p3', label: 'Ops and finance', path: '/workflows', tileIndex: 2 },
];

export const Sidebar = () => {
    const location = useLocation();
    const { logout, token } = useAuthStore();
    const { hasRole } = useActiveOrg();
    const { addMessage, unreadCounts, fetchChannels, fetchConversations } = useCommunicationStore();

    useEffect(() => {
        if (token) {
            const socket = initSocket(token);
            fetchChannels();
            fetchConversations();

            const handleMsg = (msg) => addMessage(msg);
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
        { id: 'overview', label: 'Overview', path: '/', icon: LayoutDashboard, exact: true },
        { id: 'inbox', label: 'Inbox', path: '/communication', icon: Inbox, badge: totalUnread > 0 ? totalUnread : undefined },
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
                <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-frame-label px-[12px] pb-[8px]">
                    Projects
                </div>
                <nav aria-label="Projects" className="flex flex-col gap-[2px]">
                    {PROJECT_TILES.map((proj) => (
                        <Link
                            key={proj.id}
                            to={proj.path}
                            className="flex items-center gap-[12px] h-[40px] px-[12px] rounded-control text-frame-muted no-underline font-medium hover:bg-navy-2 hover:text-white active:scale-[0.98] transition-[background,color,transform] duration-hover ease-veriflow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame"
                        >
                            <ProjectTile index={proj.tileIndex} />
                            <span className="truncate">{proj.label}</span>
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
