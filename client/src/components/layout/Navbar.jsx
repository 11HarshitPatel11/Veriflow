import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
    Search,
    Bell,
    Menu,
    LogOut,
    Settings,
    Shield,
    CheckCircle2,
    AlertCircle,
    Info,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import useAuthStore from '../../store/authStore';
import useActiveOrg from '../../hooks/useActiveOrg';
import { ThemeToggle } from '../ui/ThemeToggle';
import { Avatar } from '../ui/Avatar';

export const Navbar = ({ onMenuClick }) => {
    const { user, logout } = useAuthStore();
    const { orgName } = useActiveOrg();
    const location = useLocation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const [showNotifications, setShowNotifications] = useState(false);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const notificationRef = useRef(null);
    const userMenuRef = useRef(null);

    // Resolve current title from route path
    const getPageTitle = (path) => {
        if (path === '/' || path === '') return 'Overview';
        if (path.startsWith('/workflows/create')) return 'Create Workflow';
        if (path.startsWith('/workflows/')) return 'Workflow Details';
        if (path.startsWith('/workflows')) return 'Workflows';
        if (path.startsWith('/communication')) return 'Communication';
        if (path.startsWith('/calendar')) return 'Calendar';
        if (path.startsWith('/audit')) return 'Audit Logs';
        if (path.startsWith('/members')) return 'Members';
        if (path.startsWith('/roles')) return 'Roles Matrix';
        if (path.startsWith('/settings')) return 'Settings';
        if (path.startsWith('/dev/design')) return 'Design System';
        return 'Overview';
    };

    const currentTitle = getPageTitle(location.pathname);

    const { data: notifications = [] } = useQuery({
        queryKey: ['notifications'],
        queryFn: async () => {
            const { data } = await api.get('/notifications');
            return data;
        },
        refetchInterval: 15000,
    });

    const readMutation = useMutation({
        mutationFn: async (id) => {
            await api.patch(`/notifications/${id}/read`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
        },
    });

    const readAllMutation = useMutation({
        mutationFn: async () => {
            await api.patch('/notifications/read-all');
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
        },
    });

    // Close popovers on click outside or Escape
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                setShowNotifications(false);
            }
            if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
                setShowUserMenu(false);
            }
        };

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setShowNotifications(false);
                setShowUserMenu(false);
            }
            // Global Ctrl+K / Cmd+K search shortcut placeholder
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                navigate('/workflows');
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [navigate]);

    const displayList = notifications.filter((n) => !n.isRead);
    const unreadCount = displayList.length;

    const handleNotificationClick = (notif) => {
        if (!notif.isRead) {
            readMutation.mutate(notif._id);
        }
        setShowNotifications(false);
        if (notif.link) {
            navigate(notif.link);
        }
    };

    return (
        <header className="h-16 shrink-0 bg-frame px-4 lg:px-6 flex items-center justify-between text-frame-text select-none relative z-20">
            {/* Left: Mobile hamburger + Breadcrumb */}
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={onMenuClick}
                    aria-label="Open sidebar"
                    className="p-2 -ml-1.5 lg:hidden text-frame-muted hover:text-white rounded-controls hover:bg-white/5 transition-colors"
                >
                    <Menu className="w-5 h-5" />
                </button>

                {/* Breadcrumb: PixelCraft / Overview */}
                <div className="flex items-center gap-2 text-sm">
                    <span className="text-frame-muted font-medium hover:text-white transition-colors cursor-default">
                        {orgName || 'PixelCraft'}
                    </span>
                    <span className="text-frame-muted/60">/</span>
                    <span className="text-white font-medium">
                        {currentTitle}
                    </span>
                </div>
            </div>

            {/* Center/Right: Search + ThemeToggle + Notifications + User Avatar */}
            <div className="flex items-center gap-3 md:gap-4">
                {/* Search trigger button */}
                <button
                    type="button"
                    onClick={() => navigate('/workflows')}
                    className="hidden md:flex items-center gap-2.5 px-3 py-1.5 h-9 rounded-full bg-card/15 hover:bg-card/25 border border-line/40 hover:border-line text-sm text-frame-muted hover:text-white transition-all duration-hover ease-veriflow w-56 lg:w-72"
                >
                    <Search className="w-3.5 h-3.5 shrink-0 text-frame-muted" />
                    <span className="flex-1 text-left text-xs truncate">Search or jump to...</span>
                    <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border border-line/40 bg-frame text-[10px] font-mono text-frame-muted">
                        Ctrl K
                    </kbd>
                </button>

                {/* Theme Toggle Moon/Sun Switch */}
                <ThemeToggle />

                {/* Notifications Pill / Bell */}
                <div className="relative" ref={notificationRef}>
                    <button
                        type="button"
                        onClick={() => setShowNotifications((prev) => !prev)}
                        aria-label="View notifications"
                        aria-expanded={showNotifications}
                        className="relative p-2 rounded-full text-frame-muted hover:text-white hover:bg-white/5 transition-colors"
                    >
                        <Bell className="w-4 h-4" />
                        {unreadCount > 0 && (
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-coral rounded-full ring-2 ring-frame" />
                        )}
                    </button>

                    {showNotifications && (
                        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-card border border-line rounded-card shadow-2xl overflow-hidden z-50 animate-in fade-in duration-hover">
                            <div className="p-3.5 border-b border-line flex justify-between items-center bg-card">
                                <h3 className="font-semibold text-white text-sm">Notifications</h3>
                                {unreadCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => readAllMutation.mutate()}
                                        className="text-xs text-brand hover:text-brand-tint font-medium transition-colors"
                                    >
                                        Mark all read
                                    </button>
                                )}
                            </div>

                            <div className="max-h-80 overflow-y-auto divide-y divide-line/60">
                                {displayList.length === 0 ? (
                                    <div className="p-6 text-center text-muted text-xs">
                                        No unread notifications
                                    </div>
                                ) : (
                                    displayList.map((notif) => (
                                        <div
                                            key={notif._id}
                                            onClick={() => handleNotificationClick(notif)}
                                            className="p-3.5 hover:bg-hover transition-colors cursor-pointer flex gap-3 text-left"
                                        >
                                            <div
                                                className={`mt-0.5 shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                                                    notif.type === 'SUCCESS'
                                                        ? 'bg-pill-blue-bg text-pill-blue-text'
                                                        : notif.type === 'ACTION_REQUIRED'
                                                        ? 'bg-pill-coral-bg text-pill-coral-text'
                                                        : 'bg-hover text-muted'
                                                }`}
                                            >
                                                {notif.type === 'SUCCESS' ? (
                                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                                ) : notif.type === 'ACTION_REQUIRED' ? (
                                                    <AlertCircle className="w-3.5 h-3.5" />
                                                ) : (
                                                    <Info className="w-3.5 h-3.5" />
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs text-white font-medium line-clamp-2">
                                                    {notif.message}
                                                </p>
                                                <span className="text-[10px] text-muted mt-1 block">
                                                    {new Date(notif.createdAt).toLocaleTimeString([], {
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                    })}
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* User Avatar Menu */}
                <div className="relative" ref={userMenuRef}>
                    <button
                        type="button"
                        onClick={() => setShowUserMenu((prev) => !prev)}
                        aria-label="User menu"
                        aria-expanded={showUserMenu}
                        className="rounded-full ring-2 ring-line/50 hover:ring-brand focus:outline-none transition-all duration-hover"
                    >
                        <Avatar
                            name={user?.name || 'User'}
                            variant="illustrated"
                            index={0}
                            size={32}
                            showBorder={false}
                        />
                    </button>

                    {showUserMenu && (
                        <div className="absolute right-0 mt-2 w-56 bg-card border border-line rounded-card shadow-2xl p-1.5 z-50 animate-in fade-in duration-hover space-y-1">
                            <div className="px-3 py-2 border-b border-line/60">
                                <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
                                <p className="text-[11px] text-muted truncate">{user?.email}</p>
                            </div>

                            <Link
                                to="/settings"
                                onClick={() => setShowUserMenu(false)}
                                className="flex items-center gap-2 px-3 py-2 rounded-controls text-xs text-ink hover:text-white hover:bg-hover transition-colors"
                            >
                                <Settings className="w-4 h-4 text-muted" />
                                <span>Settings</span>
                            </Link>

                            <Link
                                to="/roles"
                                onClick={() => setShowUserMenu(false)}
                                className="flex items-center gap-2 px-3 py-2 rounded-controls text-xs text-ink hover:text-white hover:bg-hover transition-colors"
                            >
                                <Shield className="w-4 h-4 text-muted" />
                                <span>Roles Matrix</span>
                            </Link>

                            <button
                                type="button"
                                onClick={() => {
                                    setShowUserMenu(false);
                                    logout();
                                }}
                                className="flex items-center gap-2 w-full px-3 py-2 rounded-controls text-xs text-coral hover:bg-pill-coral-bg transition-colors text-left"
                            >
                                <LogOut className="w-4 h-4 text-coral" />
                                <span>Log Out</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Navbar;
