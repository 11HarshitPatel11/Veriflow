import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
    ChevronsUpDown,
    Check,
    PlusCircle,
    Key,
    Building2,
    Shield,
} from 'lucide-react';
import useAuthStore from '../../store/authStore';
import useActiveOrg from '../../hooks/useActiveOrg';

export const WorkspaceSwitcher = () => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { user, setOrg } = useAuthStore();
    const { orgId: activeOrgId, orgName, role: activeRole } = useActiveOrg();

    // Close on outside click
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    const organizations = user?.organizations || [];

    const handleSwitchOrg = (targetOrgId) => {
        if (targetOrgId && targetOrgId.toString() !== activeOrgId?.toString()) {
            setOrg(targetOrgId.toString());
            queryClient.clear();
            navigate('/');
        }
        setIsOpen(false);
    };

    const getInitials = (name = 'W') => {
        return name
            .split(' ')
            .map((n) => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
    };

    return (
        <div className="relative px-4 pb-2" ref={dropdownRef}>
            {/* Linear-style workspace trigger button */}
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-haspopup="true"
                aria-expanded={isOpen}
                className="w-full flex items-center justify-between p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all duration-200 group text-left"
            >
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-sm">
                        {getInitials(orgName)}
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-white truncate">
                            {orgName || 'Workspace'}
                        </div>
                        <div className="text-[10px] text-slate-400 font-medium tracking-wide uppercase truncate">
                            {activeRole || 'MEMBER'}
                        </div>
                    </div>
                </div>
                <ChevronsUpDown className="w-4 h-4 text-slate-400 group-hover:text-white shrink-0 ml-1" />
            </button>

            {/* Dropdown Menu */}
            {isOpen && (
                <div
                    role="menu"
                    aria-label="Workspace switcher"
                    className="absolute left-4 right-4 top-full mt-1.5 z-50 bg-slate-900 border border-white/10 rounded-xl shadow-2xl p-1.5 backdrop-blur-2xl animate-slide-up space-y-1"
                >
                    <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Workspaces
                    </div>

                    <div className="max-h-56 overflow-y-auto space-y-0.5">
                        {organizations.map((item) => {
                            const oId = (item.orgId?._id || item.orgId)?.toString();
                            const oName = item.orgId?.name || item.name || 'Workspace';
                            const oRole = item.role || 'EMPLOYEE';
                            const isActive = Boolean(oId && activeOrgId && oId === activeOrgId);

                            return (
                                <button
                                    key={oId || oName}
                                    type="button"
                                    role="menuitem"
                                    onClick={() => handleSwitchOrg(oId)}
                                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-all ${
                                        isActive
                                            ? 'bg-primary-500/15 text-primary-300 font-semibold border border-primary-500/25'
                                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                    }`}
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <div className="w-6 h-6 rounded-md bg-white/10 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                                            {getInitials(oName)}
                                        </div>
                                        <span className="truncate">{oName}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/5 text-slate-400 border border-white/5">
                                            {oRole}
                                        </span>
                                        {isActive && <Check className="w-3.5 h-3.5 text-primary-400" />}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <div className="border-t border-white/10 pt-1 space-y-0.5">
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setIsOpen(false);
                                navigate('/onboarding');
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-slate-300 hover:bg-white/5 hover:text-white transition-all"
                        >
                            <PlusCircle className="w-4 h-4 text-primary-400" />
                            <span>Create workspace</span>
                        </button>

                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setIsOpen(false);
                                navigate('/join');
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-slate-300 hover:bg-white/5 hover:text-white transition-all"
                        >
                            <Key className="w-4 h-4 text-indigo-400" />
                            <span>Join with invite</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default WorkspaceSwitcher;
