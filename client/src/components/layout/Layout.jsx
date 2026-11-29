import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { Building2, LogOut } from 'lucide-react';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import MobileNav from './MobileNav';
import useAuthStore from '../../store/authStore';

export const Layout = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const { user, logout } = useAuthStore();
    const location = useLocation();
    const shouldReduceMotion = useReducedMotion();

    // If user has no organizations
    if (user && (!Array.isArray(user.organizations) || user.organizations.length === 0)) {
        return (
            <div className="min-h-screen bg-frame flex flex-col justify-center items-center p-6 text-center select-none">
                <div className="bg-card border border-line rounded-sheet max-w-md w-full p-8 flex flex-col items-center shadow-2xl">
                    <div className="w-16 h-16 rounded-2xl bg-brand/10 border border-brand/30 flex items-center justify-center mb-6">
                        <Building2 className="w-8 h-8 text-brand-tint" />
                    </div>
                    <h2 className="text-2xl font-bold text-white mb-2">You are not in an organization yet</h2>
                    <p className="text-muted text-sm mb-6 leading-relaxed">
                        To access workflows, communication, and dashboard features, you must belong to an organization. Ask your administrator for an invite link, or accept a pending invitation sent to your email.
                    </p>
                    <div className="flex flex-col gap-3 w-full">
                        <button
                            type="button"
                            onClick={logout}
                            className="flex items-center justify-center gap-2 w-full h-11 px-4 bg-hover hover:bg-card border border-line text-ink rounded-controls font-medium transition-colors"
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
        <div className="flex h-screen w-screen bg-frame overflow-hidden relative">
            {/* Mobile Sidebar Overlay (for screens <=860px) */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm transition-opacity duration-hover"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* Sidebar: 232px wide on navy frame, slide-out drawer on mobile */}
            <div
                className={`
                    fixed lg:static inset-y-0 left-0 z-50 lg:z-auto
                    transform transition-transform duration-toggle ease-veriflow lg:translate-x-0
                    ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
                `}
            >
                <Sidebar onClose={() => setIsSidebarOpen(false)} />
            </div>

            {/* Main Application Container */}
            <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-frame">
                {/* 64px Topbar on navy frame */}
                <Navbar onMenuClick={() => setIsSidebarOpen(true)} />

                {/* Mobile Horizontally Scrolling Pill Nav (screens <=860px) */}
                <MobileNav />

                {/* Main Content Sheet Area */}
                {/* Navy frame surrounds the inset 20px-rounded sheet on desktop */}
                <div className="flex-1 min-w-0 p-2 sm:p-3 lg:p-4 bg-frame flex flex-col overflow-hidden">
                    <main
                        className="flex-1 w-full h-full bg-sheet text-ink rounded-sheet border border-line/40 overflow-y-auto overflow-x-hidden p-4 sm:p-6 md:p-8 lg:p-10 transition-colors duration-hover"
                    >
                        <Motion.div
                            key={location.pathname}
                            initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                                duration: shouldReduceMotion ? 0 : 0.25,
                                ease: [0.2, 0.7, 0.2, 1],
                            }}
                            className="min-h-full w-full max-w-7xl mx-auto"
                        >
                            <Outlet />
                        </Motion.div>
                    </main>
                </div>
            </div>
        </div>
    );
};

export default Layout;
