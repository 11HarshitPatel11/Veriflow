import React, { useState, useEffect, useRef, Suspense } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { Building2, LogOut } from 'lucide-react';
import AppShellLayout from './AppShellLayout';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import MobileNav from './MobileNav';
import useAuthStore from '../../store/authStore';
import { NAVIGATION_CHORDS, isTypingTarget } from '../command-palette/commandRegistry';

const CommandPalette = React.lazy(() => import('../command-palette/CommandPalette'));

export const Layout = () => {
    const { user, logout } = useAuthStore();
    const location = useLocation();
    const navigate = useNavigate();
    const shouldReduceMotion = useReducedMotion();
    const [paletteOpen, setPaletteOpen] = useState(false);
    const chordTimerRef = useRef(null);
    const awaitingChordRef = useRef(false);

    useEffect(() => {
        const clearChord = () => {
            awaitingChordRef.current = false;
            if (chordTimerRef.current) {
                clearTimeout(chordTimerRef.current);
                chordTimerRef.current = null;
            }
        };

        const handleKeyDown = (e) => {
            // Ctrl/Cmd+K always toggles palette (except if modified further)
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                clearChord();
                setPaletteOpen((prev) => !prev);
                return;
            }

            // Skip chord shortcuts while typing inside form inputs or when palette/modifiers active
            if (paletteOpen || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) {
                clearChord();
                return;
            }

            const key = e.key.toLowerCase();
            if (awaitingChordRef.current) {
                const target = NAVIGATION_CHORDS[key];
                clearChord();
                if (target) {
                    e.preventDefault();
                    navigate(target.path);
                }
                return;
            }

            if (key === 'g') {
                awaitingChordRef.current = true;
                chordTimerRef.current = setTimeout(() => {
                    awaitingChordRef.current = false;
                }, 900);
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => {
            clearChord();
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [navigate, paletteOpen]);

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
            topbar={<Navbar onOpenPalette={() => setPaletteOpen(true)} />}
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

            {paletteOpen && (
                <Suspense fallback={null}>
                    <CommandPalette isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} />
                </Suspense>
            )}
        </AppShellLayout>
    );
};

export default Layout;
