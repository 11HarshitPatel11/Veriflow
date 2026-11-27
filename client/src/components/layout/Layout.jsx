import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import useAuthStore from '../../store/authStore';
import { Building2, LogOut } from 'lucide-react';

const Layout = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const { user, logout } = useAuthStore();

    if (user && (!Array.isArray(user.organizations) || user.organizations.length === 0)) {
        return (
            <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-6 text-center">
                <div className="glass-card max-w-md w-full p-8 flex flex-col items-center">
                    <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-6">
                        <Building2 className="w-8 h-8 text-amber-400" />
                    </div>
                    <h2 className="text-2xl font-bold text-white mb-2">You are not in an organization yet</h2>
                    <p className="text-slate-400 text-sm mb-6 leading-relaxed">
                        To access workflows, communication, and dashboard features, you must belong to an organization. Ask your administrator for an invite link, or accept a pending invitation sent to your email.
                    </p>
                    <div className="flex flex-col gap-3 w-full">
                        <button
                            onClick={logout}
                            className="flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-medium transition-colors"
                        >
                            <LogOut className="w-4 h-4" />
                            Log Out
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-screen bg-slate-950 overflow-hidden relative">
            {/* Mobile Sidebar Overlay */}
            {isSidebarOpen && (
                <div 
                    className="fixed inset-0 bg-black/50 z-20 lg:hidden backdrop-blur-sm"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}
            
            {/* Sidebar with slide-in animation on mobile */}
            <div className={`fixed lg:static inset-y-0 left-0 z-30 transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                <Sidebar onClose={() => setIsSidebarOpen(false)} />
            </div>

            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                <Navbar onMenuClick={() => setIsSidebarOpen(true)} />
                <main className="flex-1 overflow-x-hidden overflow-y-auto bg-slate-950 p-4 lg:p-6 w-full">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default Layout;
