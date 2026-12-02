import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { Building2, LogOut } from 'lucide-react';
import AppShellLayout from './AppShellLayout';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import MobileNav from './MobileNav';
import useAuthStore from '../../store/authStore';

export const Layout = () => {
    const { user, logout } = useAuthStore();
    const location = useLocation();
    const shouldReduceMotion = useReducedMotion();

    if (user && (!Array.isArray(user.organizations) || user.organizations.length === 0)) {
        return (
            <div className="min-h-screen bg-frame flex flex-col justify-center items-center p-6 text-center select-none">
                <div className="bg-card border border-line rounded-sheet max-w-md w-full p-8 flex flex-col items-center shadow-2xl">
                    <div className="w-16 h-16 rounded-2xl bg-brand/10 border border-brand/30 flex items-center justify-center mb-6">
                        <Building2 className="w-8 h-8 text-brand-tint" />
                    </div>
                    <h2 className="text-2xl font-bold text-ink mb-2">You are not in an organization yet</h2>
                    <p className="text-muted text-sm mb-6 leading-relaxed">
                        To access workflows, communication, and dashboard features, you must belong to an organization. Ask your administrator for an invite link, or accept a pending invitation sent to your email.
                    </p>
                    <div className="flex flex-col gap-3 w-full">
                        <button
                            type="button"
                            onClick={logout}
                            className="flex items-center justify-center gap-2 w-full h-11 px-4 bg-hover hover:bg-card border border-line text-ink rounded-control font-medium transition-colors"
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
        <AppShellLayout
            sidebar={<Sidebar />}
            topbar={<Navbar />}
            mobileNav={<MobileNav />}
        >
            <Motion.div
                key={location.pathname}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                    duration: shouldReduceMotion ? 0 : 0.25,
                    ease: [0.2, 0.7, 0.2, 1],
                }}
                className="min-h-full w-full min-w-0 flex-1 flex flex-col"
            >
                <Outlet />
            </Motion.div>
        </AppShellLayout>
    );
};

export default Layout;
