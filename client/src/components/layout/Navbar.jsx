import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
    Search,
    Bell,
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
import { initSocket } from '../../lib/socket';
import { groupNotifications } from '../../utils/notificationGrouping';

export const Navbar = ({ onOpenPalette }) => {
    const { user, token, logout } = useAuthStore();
    const { orgId, orgName } = useActiveOrg();
    const location = useLocation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const [showNotifications, setShowNotifications] = useState(false);
    const [showLowPriority, setShowLowPriority] = useState(false);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const notificationRef = useRef(null);
    const userMenuRef = useRef(null);

    const getPageTitle = (path) => {
        if (path === '/' || path === '') return 'Overview';
        if (path.startsWith('/workflows/create')) return 'Create Workflow';
        if (path.startsWith('/workflows/')) return 'Workflow Details';
        if (path.startsWith('/workflows')) return 'Workflows';
        if (path.startsWith('/projects/new')) return 'New Project';
        if (path.startsWith('/projects/')) return 'Project';
        if (path.startsWith('/projects')) return 'Projects';
        if (path.startsWith('/communication')) return 'Communication';
        if (path.startsWith('/calendar')) return 'Calendar';
        if (path.startsWith('/audit')) return 'Audit Logs';
        if (path.startsWith('/members')) return 'Members';
        if (path.startsWith('/roles')) return 'Roles Matrix';
        if (path.startsWith('/settings')) return 'Settings';
        if (path.startsWith('/decisions')) return 'Decision Log';
        return 'Overview';
    };

    const currentTitle = getPageTitle(location.pathname);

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
        if (!token) return undefined;
        const socket = initSocket(token);
        const onNewNotification = (payload) => {
            if (!payload?.userId || payload.userId === user?._id) {
                queryClient.invalidateQueries({ queryKey: ['notifications'] });
            }
        };
        socket.on('new_notification', onNewNotification);
        return () => {
            socket.off('new_notification', onNewNotification);
        };
    }, [token, user?._id, queryClient]);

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
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [navigate]);

    const { urgent, normal, low, badgeCount } = groupNotifications(notifications);
    const unreadCount = badgeCount;

    const handleToggleNotifications = () => {
        setShowNotifications((prev) => {
            const next = !prev;
            if (next && unreadCount > 0) {
                readAllMutation.mutate();
            }
            return next;
        });
    };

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
        <header className="flex items-center gap-[14px] h-[64px] pl-[12px] pr-[8px] text-frame-muted max-[860px]:h-[56px] max-[860px]:px-[16px] max-[860px]:gap-[8px] select-none relative z-20 min-w-0">
            {/* Breadcrumb (.crumb): hidden on mobile <= 860px */}
            <div className="max-[860px]:hidden truncate">
                {orgName || 'Workspace'} / <b className="text-white font-bold">{currentTitle}</b>
            </div>

            {/* Search / Command Trigger (.search) */}
            <button
                type="button"
                aria-label="Open command palette"
                onClick={() => {
                    if (onOpenPalette) onOpenPalette();
                    else navigate('/workflows');
                }}
                className="ml-auto flex items-center gap-[10px] w-[320px] min-w-0 h-[40px] px-[12px] rounded-control bg-navy-2 border border-navy-line text-frame-muted font-sans cursor-pointer transition-colors duration-hover ease-veriflow hover:border-brand-tint hover:text-white max-[860px]:w-auto max-[860px]:flex-1 max-[860px]:ml-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame"
            >
                <Search className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">Search or jump to…</span>
                <span className="ml-auto text-[11px] font-bold border border-navy-line rounded-chip px-[6px] py-[1px] text-white shrink-0 max-[860px]:hidden">
                    Ctrl K
                </span>
            </button>

            {/* Notifications popover */}
            <div className="relative shrink-0" ref={notificationRef}>
                <button
                    type="button"
                    onClick={handleToggleNotifications}
                    aria-label="View notifications"
                    aria-expanded={showNotifications}
                    className="relative w-9 h-9 rounded-full flex items-center justify-center text-frame-muted hover:text-white hover:bg-navy-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame"
                >
                    <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
                    {unreadCount > 0 && (
                        <span
                            aria-label={`${unreadCount} unread notifications`}
                            className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-coral text-on-coral text-[10px] font-bold flex items-center justify-center ring-2 ring-frame tabular-nums"
                        >
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </button>

                {showNotifications && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-card border border-line rounded-card shadow-2xl overflow-hidden z-50 text-ink">
                        <div className="p-3.5 border-b border-line flex justify-between items-center bg-card">
                            <h3 className="font-bold text-ink text-sm">Notifications</h3>
                            {unreadCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => readAllMutation.mutate()}
                                    className="text-xs text-brand hover:underline font-bold"
                                >
                                    Mark all read
                                </button>
                            )}
                        </div>

                        <div className="max-h-80 overflow-y-auto divide-y divide-line">
                            {urgent.length === 0 && normal.length === 0 && low.length === 0 ? (
                                <div className="p-6 text-center text-muted text-xs">
                                    No notifications
                                </div>
                            ) : (
                                <>
                                    {urgent.map((notif) => (
                                        <div
                                            key={notif._id}
                                            onClick={() => handleNotificationClick(notif)}
                                            className="p-3.5 hover:bg-hover transition-colors cursor-pointer flex gap-3 text-left bg-pill-coral-bg/20"
                                        >
                                            <div className="mt-0.5 shrink-0 w-7 h-7 rounded-full flex items-center justify-center bg-pill-coral-bg text-pill-coral-text">
                                                <AlertCircle className="w-3.5 h-3.5" />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5 mb-0.5">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-pill-coral-text">
                                                        Urgent
                                                    </span>
                                                </div>
                                                <p className="text-xs text-ink font-medium line-clamp-2">
                                                    {notif.message}
                                                </p>
                                                <span className="text-[11px] text-muted mt-1 block">
                                                    {new Date(notif.createdAt).toLocaleTimeString([], {
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                    })}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                    {normal.map((notif) => (
                                        <div
                                            key={notif._id}
                                            onClick={() => handleNotificationClick(notif)}
                                            className="p-3.5 hover:bg-hover transition-colors cursor-pointer flex gap-3 text-left"
                                        >
                                            <div
                                                className={`mt-0.5 shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                                                    notif.type === 'SUCCESS'
                                                        ? 'bg-pill-blue-bg text-pill-blue-text'
                                                        : 'bg-pill-neutral-bg text-pill-neutral-text'
                                                }`}
                                            >
                                                {notif.type === 'SUCCESS' ? (
                                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                                ) : (
                                                    <Info className="w-3.5 h-3.5" />
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs text-ink font-medium line-clamp-2">
                                                    {notif.message}
                                                </p>
                                                <span className="text-[11px] text-muted mt-1 block">
                                                    {new Date(notif.createdAt).toLocaleTimeString([], {
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                    })}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                    {low.length > 0 && (
                                        <div>
                                            <button
                                                type="button"
                                                onClick={() => setShowLowPriority((v) => !v)}
                                                className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-muted hover:bg-hover flex items-center justify-between"
                                            >
                                                <span>Low priority ({low.length})</span>
                                                <span>{showLowPriority ? 'Hide' : 'Show'}</span>
                                            </button>
                                            {showLowPriority &&
                                                low.map((notif) => (
                                                    <div
                                                        key={notif._id}
                                                        onClick={() => handleNotificationClick(notif)}
                                                        className="px-3.5 py-2.5 hover:bg-hover transition-colors cursor-pointer text-xs text-muted border-t border-line"
                                                    >
                                                        {notif.message}
                                                    </div>
                                                ))}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="p-2.5 border-t border-line bg-card flex justify-end">
                            <Link
                                to="/settings?tab=notifications"
                                onClick={() => setShowNotifications(false)}
                                className="text-xs font-bold text-brand hover:underline no-underline"
                            >
                                Preferences
                            </Link>
                        </div>
                    </div>
                )}
            </div>

            {/* Theme Toggle */}
            <ThemeToggle />

            {/* User Avatar (.me.av) */}
            <div className="relative" ref={userMenuRef}>
                <button
                    type="button"
                    onClick={() => setShowUserMenu((prev) => !prev)}
                    aria-label="User menu"
                    aria-expanded={showUserMenu}
                    className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame block"
                >
                    <Avatar
                        illustratedVariant={1}
                        alt={user?.name || 'User avatar'}
                        name={user?.name || 'User'}
                        size="md"
                        className="border-2 border-navy-line"
                    />
                </button>

                {showUserMenu && (
                    <div className="absolute right-0 mt-2 w-56 bg-navy-2 border border-navy-line rounded-row shadow-2xl p-1.5 z-50 space-y-1 text-white">
                        <div className="px-3 py-2 border-b border-navy-line">
                            <p className="text-xs font-bold text-white truncate">{user?.name}</p>
                            <p className="text-[11px] text-frame-muted truncate">{user?.email}</p>
                        </div>

                        <Link
                            to="/settings"
                            onClick={() => setShowUserMenu(false)}
                            className="flex items-center gap-2 px-3 py-2 rounded-control text-xs text-frame-muted hover:text-white hover:bg-frame transition-colors"
                        >
                            <Settings className="w-4 h-4" />
                            <span>Settings</span>
                        </Link>

                        <Link
                            to="/roles"
                            onClick={() => setShowUserMenu(false)}
                            className="flex items-center gap-2 px-3 py-2 rounded-control text-xs text-frame-muted hover:text-white hover:bg-frame transition-colors"
                        >
                            <Shield className="w-4 h-4" />
                            <span>Roles Matrix</span>
                        </Link>

                        <button
                            type="button"
                            onClick={() => {
                                setShowUserMenu(false);
                                logout();
                            }}
                            className="flex items-center gap-2 w-full px-3 py-2 rounded-control text-xs text-coral hover:bg-pill-coral-bg transition-colors text-left"
                        >
                            <LogOut className="w-4 h-4 text-coral" />
                            <span>Log Out</span>
                        </button>
                    </div>
                )}
            </div>
        </header>
    );
};

export default Navbar;
