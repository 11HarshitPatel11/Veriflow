import { useState, useRef, useEffect } from 'react';
import { Bell, Search, User, Menu, X, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import useAuthStore from '../../store/authStore';
import { useNavigate } from 'react-router-dom';

const Navbar = ({ onMenuClick }) => {
    const { user, orgId } = useAuthStore();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [showNotifications, setShowNotifications] = useState(false);
    const notificationRef = useRef(null);

    const activeOrgId = orgId || localStorage.getItem('orgId');
    const currentOrg = user?.organizations?.find(o => {
        const id = (o.orgId?._id || o.orgId)?.toString();
        return id && activeOrgId && id === activeOrgId.toString();
    });
    const role = currentOrg?.role;
    const orgName = currentOrg?.orgId?.name || 'Organization';

    const { data: notifications = [] } = useQuery({
        queryKey: ['notifications'],
        queryFn: async () => {
            const { data } = await api.get('/notifications');
            return data;
        },
        refetchInterval: 15000 // Refetch every 15 seconds
    });

    const readMutation = useMutation({
        mutationFn: async (id) => {
            await api.patch(`/notifications/${id}/read`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
        }
    });

    const readAllMutation = useMutation({
        mutationFn: async () => {
            await api.patch('/notifications/read-all');
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
        }
    });

    // Close notification dropdown when clicked outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                setShowNotifications(false);
            }
        };

        if (showNotifications) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showNotifications]);

    const handleSearch = (e) => {
        if (e.key === 'Enter' && e.target.value.trim()) {
            navigate(`/workflows?search=${encodeURIComponent(e.target.value.trim())}`);
            e.target.value = '';
        }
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

    // Filter to only show unread notifications
    const displayList = notifications.filter(n => !n.isRead);
    const unreadCount = displayList.length;

    return (
        <header className="h-16 md:h-20 border-b border-white/10 px-4 md:px-8 flex items-center justify-between bg-slate-950/50 backdrop-blur-md sticky top-0 z-10">
            <div className="flex items-center gap-3 md:gap-4">
                <button 
                    onClick={onMenuClick}
                    className="p-2 -ml-2 lg:hidden text-slate-400 hover:text-white transition-colors"
                >
                    <Menu className="w-6 h-6" />
                </button>
                <div className="hidden lg:flex items-center bg-white/5 border border-white/10 rounded-full px-4 py-2 w-96">
                    <Search className="w-4 h-4 text-slate-400" />
                    <input
                        type="text"
                        onKeyDown={handleSearch}
                        placeholder="Search tasks, workflows..."
                        className="bg-transparent border-none outline-none text-sm ml-3 w-full text-slate-200 placeholder:text-slate-500"
                    />
                </div>
            </div>

            <div className="flex items-center gap-4 md:gap-6">
                <div className="hidden md:flex flex-col items-end">
                    <span className="text-sm font-medium text-slate-200">{user?.name}</span>
                    <span className="text-xs text-primary-400 font-semibold">{role} @ {orgName}</span>
                </div>

                <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center p-0.5 overflow-hidden">
                    <div className="w-full h-full rounded-full bg-gradient-to-br from-primary-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xs md:text-sm">
                        {user?.name?.charAt(0)}
                    </div>
                </div>

                <div className="relative" ref={notificationRef}>
                    <button 
                        onClick={() => setShowNotifications(!showNotifications)}
                        className="relative p-2 text-slate-400 hover:text-white transition-colors"
                    >
                        <Bell className="w-5 h-5" />
                        {unreadCount > 0 && (
                            <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-slate-950"></span>
                        )}
                    </button>

                    {showNotifications && (
                        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-slate-900 border border-slate-700 shadow-2xl rounded-2xl overflow-hidden z-50 animate-slide-up">
                            <div className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-800/80">
                                <h3 className="font-bold text-white">Notifications</h3>
                                {unreadCount > 0 && (
                                    <button 
                                        onClick={() => readAllMutation.mutate()}
                                        className="text-xs text-primary-400 hover:text-primary-300 font-medium"
                                    >
                                        Mark all read
                                    </button>
                                )}
                            </div>
                            <div className="max-h-96 overflow-y-auto">
                                {displayList.length === 0 ? (
                                    <div className="p-8 text-center text-slate-500 text-sm bg-slate-900">
                                        No new notifications right now.
                                    </div>
                                ) : (
                                    <div className="divide-y divide-slate-800 bg-slate-900">
                                        {displayList.map((notif) => (
                                            <div 
                                                key={notif._id} 
                                                onClick={() => handleNotificationClick(notif)}
                                                className="p-4 hover:bg-slate-800 transition-colors cursor-pointer flex gap-3 bg-primary-500/5"
                                            >
                                                <div className={`mt-0.5 shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                                                    notif.type === 'SUCCESS' ? 'bg-emerald-500/20 text-emerald-400' :
                                                    notif.type === 'WARNING' ? 'bg-amber-500/20 text-amber-400' :
                                                    notif.type === 'ACTION_REQUIRED' ? 'bg-rose-500/20 text-rose-400' :
                                                    'bg-primary-500/20 text-primary-400'
                                                }`}>
                                                    {notif.type === 'SUCCESS' ? <CheckCircle2 className="w-4 h-4" /> :
                                                     notif.type === 'WARNING' || notif.type === 'ACTION_REQUIRED' ? <AlertCircle className="w-4 h-4" /> :
                                                     <Info className="w-4 h-4" />}
                                                </div>
                                                <div>
                                                    <p className="text-sm text-white font-medium">
                                                        {notif.message}
                                                    </p>
                                                    <span className="text-[10px] text-slate-400 mt-1 block">
                                                        {new Date(notif.createdAt).toLocaleString()}
                                                    </span>
                                                </div>
                                                <div className="w-2 h-2 rounded-full bg-primary-500 mt-2 shrink-0"></div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Navbar;
