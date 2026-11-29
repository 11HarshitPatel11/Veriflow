import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    LayoutDashboard,
    GitBranch,
    History,
    Settings,
    LogOut,
    PlusCircle,
    MessageSquare,
    Calendar as CalendarIcon,
    Users,
} from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

import useAuthStore from '../../store/authStore';
import useActiveOrg from '../../hooks/useActiveOrg';
import useCommunicationStore from '../../store/communicationStore';
import { initSocket } from '../../lib/socket';
import WorkspaceSwitcher from './WorkspaceSwitcher';

function cn(...inputs) {
    return twMerge(clsx(inputs));
}

export const Sidebar = ({ onClose }) => {
    const location = useLocation();
    const { logout } = useAuthStore();
    const { hasRole } = useActiveOrg();

    const menuItems = [
        { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard', path: '/' },
        { id: 'workflows', icon: GitBranch, label: 'Workflows', path: '/workflows' },
        { id: 'create_workflow', icon: PlusCircle, label: 'Create workflow', path: '/workflows/create' },
        { id: 'communication', icon: MessageSquare, label: 'Communication', path: '/communication' },
        { id: 'calendar', icon: CalendarIcon, label: 'Calendar', path: '/calendar' },
        { icon: Users, label: 'Members', path: '/members', roles: ['ADMIN', 'HR'] },
        { icon: History, label: 'Audit Logs', path: '/audit', roles: ['ADMIN', 'HR'] },
        { icon: Settings, label: 'Roles Matrix', path: '/roles', roles: ['ADMIN'] },
        { icon: Settings, label: 'Settings', path: '/settings' },
    ];

    const filteredMenuItems = menuItems.filter((item) => {
        if (!item.roles) return true;
        return hasRole(...item.roles);
    });

    const { addMessage, unreadCounts, fetchChannels, fetchConversations } = useCommunicationStore();
    const { token } = useAuthStore();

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

    const totalUnread = Object.values(unreadCounts).reduce((a, b) => a + b, 0);

    return (
        <aside className="w-64 glass border-r border-white/10 flex flex-col h-full bg-slate-900/50 backdrop-blur-xl">
            <div className="p-5 pb-3">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/20">
                        <GitBranch className="text-white w-5 h-5" />
                    </div>
                    <span className="text-lg font-bold gradient-text tracking-wide">Veriflow</span>
                </div>
            </div>

            {/* Linear-style workspace switcher */}
            <WorkspaceSwitcher />

            <nav className="flex-1 px-4 space-y-1 mt-2 overflow-y-auto">
                {filteredMenuItems.map((item) => (
                    <Link
                        key={item.path}
                        to={item.path}
                        onClick={onClose}
                        className={cn(
                            'flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-200 group text-sm',
                            location.pathname === item.path
                                ? 'bg-primary-500/10 text-primary-400 border border-primary-500/20 shadow-[0_0_15px_rgba(14,165,233,0.1)]'
                                : 'text-slate-400 hover:bg-white/5 hover:text-white'
                        )}
                    >
                        <item.icon
                            className={cn(
                                'w-4 h-4',
                                location.pathname === item.path ? 'text-primary-400' : 'group-hover:text-white'
                            )}
                        />
                        <span className="font-medium">{item.label}</span>
                        {item.id === 'communication' && totalUnread > 0 && (
                            <span className="ml-auto bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-[0_0_10px_rgba(239,68,68,0.5)]">
                                {totalUnread}
                            </span>
                        )}
                    </Link>
                ))}
            </nav>

            <div className="p-4 mt-auto border-t border-white/5">
                <button
                    onClick={logout}
                    className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-all duration-200 w-full text-sm"
                >
                    <LogOut className="w-4 h-4" />
                    <span className="font-medium">Logout</span>
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
