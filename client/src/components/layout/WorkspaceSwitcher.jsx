import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
    ChevronsUpDown,
    Check,
    PlusCircle,
    Key,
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

    // Close on outside click or Escape
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            document.addEventListener('keydown', handleKeyDown);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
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
        <div className="relative px-3 pb-2 select-none" ref={dropdownRef}>
            {/* Linear-style workspace trigger button */}
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-haspopup="true"
                aria-expanded={isOpen}
                aria-label="Switch workspace"
                className="w-full flex items-center justify-between p-2 rounded-controls bg-card/60 hover:bg-card border border-line/60 transition-all duration-hover ease-veriflow group text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-frame"
            >
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-controls bg-brand flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-sm">
                        {getInitials(orgName)}
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-white truncate leading-tight">
                            {orgName || 'Workspace'}
                        </div>
                        <div className="text-[11px] text-frame-muted font-medium tracking-wide uppercase truncate mt-0.5">
                            {activeRole || 'MEMBER'} · {organizations.length} {organizations.length === 1 ? 'org' : 'orgs'}
                        </div>
                    </div>
                </div>
                <ChevronsUpDown className="w-4 h-4 text-frame-muted group-hover:text-white shrink-0 ml-1.5 transition-colors" />
            </button>

            {/* Dropdown Menu */}
            {isOpen && (
                <div
                    role="menu"
                    aria-label="Workspace switcher"
                    className="absolute left-3 right-3 top-full mt-1.5 z-50 bg-card border border-line rounded-card shadow-2xl p-1.5 backdrop-blur-2xl animate-in fade-in duration-hover space-y-1"
                >
                    <div className="px-2.5 py-1 text-label font-bold text-muted uppercase tracking-label">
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
                                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-controls text-xs font-medium transition-colors ${
                                        isActive
                                            ? 'bg-pill-blue-bg text-brand-text-on-dark font-semibold border border-brand/30'
                                            : 'text-ink hover:bg-hover hover:text-white'
                                    }`}
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <div className="w-6 h-6 rounded-small bg-brand/20 border border-brand/30 flex items-center justify-center text-[10px] font-bold text-brand-tint shrink-0">
                                            {getInitials(oName)}
                                        </div>
                                        <span className="truncate">{oName}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-frame/60 text-muted border border-line/50">
                                            {oRole}
                                        </span>
                                        {isActive && <Check className="w-3.5 h-3.5 text-brand" />}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <div className="border-t border-line/60 pt-1 space-y-0.5">
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setIsOpen(false);
                                navigate('/onboarding');
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-controls text-xs text-muted hover:text-white hover:bg-hover transition-colors"
                        >
                            <PlusCircle className="w-4 h-4 text-brand-tint" />
                            <span>Create workspace</span>
                        </button>

                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setIsOpen(false);
                                navigate('/join');
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-controls text-xs text-muted hover:text-white hover:bg-hover transition-colors"
                        >
                            <Key className="w-4 h-4 text-brand-tint" />
                            <span>Join with invite</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default WorkspaceSwitcher;
