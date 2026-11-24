import { Link, useLocation } from 'react-router-dom';
import {
    LayoutDashboard,
    GitBranch,
    FileCheck,
    AlertCircle,
    History,
    Settings,
    LogOut,
    PlusCircle,
    MessageSquare,
    Calendar as CalendarIcon,
    Users
} from 'lucide-react';
import useAuthStore from '../../store/authStore';
import useCommunicationStore from '../../store/communicationStore';
import { initSocket } from '../../lib/socket';
import { useEffect } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs) {
    return twMerge(clsx(inputs));
}

const Sidebar = ({ onClose }) => {
    const location = useLocation();
    const { logout, user, orgId } = useAuthStore();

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

    const activeOrgId = orgId || localStorage.getItem('orgId');
    const currentOrg = user?.organizations?.find(o => {
        const id = (o.orgId?._id || o.orgId)?.toString();
        return id && activeOrgId && id === activeOrgId.toString();
    });
    const currentRole = currentOrg?.role;

    const filteredMenuItems = menuItems.filter(item => {
        if (!item.roles) return true;
        return item.roles.includes(currentRole);
    });

    const { addMessage, unreadCounts, fetchChannels, fetchConversations } = useCommunicationStore();
    const { token } = useAuthStore();

    useEffect(() => {
        if (token) {
            const socket = initSocket(token);
            
            // Rehydrate immediately so we join the real time rooms globally
            fetchChannels();
            fetchConversations();

            const handleMsg = (msg) => { addMessage(msg); };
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
            <div className="p-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center">
                        <GitBranch className="text-white w-6 h-6" />
                    </div>
                    <span className="text-xl font-bold gradient-text">ORBIT</span>
                </div>
            </div>

            <nav className="flex-1 px-4 space-y-2 mt-4">
                {filteredMenuItems.map((item) => (
                    <Link
                        key={item.path}
                        to={item.path}
                        onClick={onClose}
                        className={cn(
                            "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 group",
                            location.pathname === item.path

                                ? "bg-primary-500/10 text-primary-400 border border-primary-500/20 shadow-[0_0_15px_rgba(14,165,233,0.1)]"
                                : "text-slate-400 hover:bg-white/5 hover:text-white"
                        )}
                    >
                        <item.icon className={cn(
                            "w-5 h-5",
                            location.pathname === item.path ? "text-primary-400" : "group-hover:text-white"
                        )} />
                        <span className="font-medium">{item.label}</span>
                        {item.id === 'communication' && totalUnread > 0 && (
                            <span className="ml-auto bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-[0_0_10px_rgba(239,68,68,0.5)]">
                                {totalUnread}
                            </span>
                        )}
                    </Link>
                ))}
            </nav>

            <div className="p-4 mt-auto">
                <button
                    onClick={logout}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-all duration-300 w-full"
                >
                    <LogOut className="w-5 h-5" />
                    <span className="font-medium">Logout</span>
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
