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

    const formatRole = (role = 'MEMBER') => {
        const r = String(role).toLowerCase();
        return r.charAt(0).toUpperCase() + r.slice(1);
    };

    return (
        <div className="relative select-none" ref={dropdownRef}>
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-haspopup="true"
                aria-expanded={isOpen}
                aria-label="Switch workspace"
                className="w-full flex items-center gap-[10px] p-[10px] border border-navy-line rounded-control bg-navy-2 text-white font-sans text-left cursor-pointer transition-colors duration-hover ease-veriflow hover:border-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame"
            >
                <div className="w-[28px] h-[28px] rounded-[7px] bg-brand grid place-items-center font-bold text-white shrink-0">
                    {(orgName || 'W').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                    <b className="block text-[14px] leading-[1.2] font-bold text-white truncate">
                        {orgName || 'Workspace'}
                    </b>
                    <small className="text-frame-muted text-[12px] block truncate">
                        {formatRole(activeRole)} · {organizations.length} {organizations.length === 1 ? 'org' : 'orgs'}
                    </small>
                </div>
                <ChevronsUpDown className="w-[18px] h-[18px] ml-auto text-frame-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>

            {isOpen && (
                <div
                    role="menu"
                    aria-label="Workspace switcher"
                    className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-navy-2 border border-navy-line rounded-row shadow-2xl p-1.5 space-y-1 text-white"
                >
                    <div className="px-2.5 py-1 text-[11px] font-bold text-frame-label uppercase tracking-[0.12em]">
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
                                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-control text-xs font-medium transition-colors ${
                                        isActive
                                            ? 'bg-brand text-white font-bold'
                                            : 'text-frame-muted hover:bg-frame hover:text-white'
                                    }`}
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="w-6 h-6 rounded-[6px] bg-brand/30 flex items-center justify-center text-[11px] font-bold text-white shrink-0">
                                            {oName.charAt(0).toUpperCase()}
                                        </span>
                                        <span className="truncate">{oName}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-frame/70 text-frame-muted">
                                            {oRole}
                                        </span>
                                        {isActive && <Check className="w-3.5 h-3.5 text-white" />}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <div className="border-t border-navy-line pt-1 space-y-0.5">
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setIsOpen(false);
                                navigate('/onboarding');
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-control text-xs text-frame-muted hover:text-white hover:bg-frame transition-colors"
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
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-control text-xs text-frame-muted hover:text-white hover:bg-frame transition-colors"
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
