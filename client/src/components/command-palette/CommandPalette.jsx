import React, { useState, useEffect, useRef, useMemo, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
    Search,
    PlusCircle,
    Sun,
    Moon,
    LogOut,
    LayoutDashboard,
    SquareKanban,
    MessageSquare,
    Calendar,
    Users,
    ClipboardList,
    ShieldCheck,
    Settings,
    Building2,
    CornerDownLeft,
} from 'lucide-react';
import useAuthStore from '../../store/authStore';
import useActiveOrg from '../../hooks/useActiveOrg';
import { useTheme } from '../../context/themeContextDef';
import {
    matchCommands,
    computePaletteNextIndex,
    subscribeRegistry,
    getDynamicCommands,
} from './commandRegistry';

/**
 * Accessible Modal Command Palette (Ctrl/Cmd+K).
 * - Grouped results (Actions, Jump to)
 * - Up/Down/Home/End/Enter/Escape navigation
 * - Highlighted row with crisp blue inset bar
 * - Focus trap & return-focus on close
 * - aria-activedescendant listbox wiring
 */
export function CommandPalette({ isOpen, onClose }) {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user, setOrg, logout } = useAuthStore();
    const { orgId: activeOrgId, hasRole } = useActiveOrg();
    const { isDark, toggleTheme } = useTheme();

    const [query, setQuery] = useState('');
    const [activeIndex, setActiveIndex] = useState(0);
    const [registryTick, setRegistryTick] = useState(0);

    const inputRef = useRef(null);
    const modalRef = useRef(null);
    const listItemRefs = useRef([]);
    const previousFocusRef = useRef(null);

    const listboxId = useId();
    const titleId = useId();

    useEffect(() => {
        return subscribeRegistry(() => setRegistryTick((n) => n + 1));
    }, []);

    // Capture trigger focus & lock background scroll on open
    useEffect(() => {
        if (!isOpen) return;

        previousFocusRef.current = document.activeElement;
        const raf = requestAnimationFrame(() => {
            inputRef.current?.focus();
        });

        const handleGlobalKey = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                onClose?.();
                return;
            }
            // Trap Tab inside palette modal
            if (e.key === 'Tab' && modalRef.current) {
                const focusables = modalRef.current.querySelectorAll(
                    'input, button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
                );
                if (focusables.length === 0) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };

        document.addEventListener('keydown', handleGlobalKey);
        return () => {
            cancelAnimationFrame(raf);
            document.removeEventListener('keydown', handleGlobalKey);
            if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
                previousFocusRef.current.focus();
            }
        };
    }, [isOpen, onClose]);

    const dynamicList = useMemo(() => {
        void registryTick;
        return getDynamicCommands();
    }, [registryTick]);

    const allCommands = useMemo(() => {
        const organizations = user?.organizations || [];

        const workspaceActions = organizations
            .filter((item) => {
                const id = (item.orgId?._id || item.orgId)?.toString();
                return id && id !== activeOrgId?.toString();
            })
            .map((item) => {
                const oId = (item.orgId?._id || item.orgId).toString();
                const oName = item.orgId?.name || item.name || 'Workspace';
                return {
                    id: `switch-org-${oId}`,
                    group: 'Actions',
                    label: `Switch workspace to ${oName}`,
                    subtitle: `Role: ${item.role || 'EMPLOYEE'}`,
                    keywords: `organization workspace switch ${oName}`,
                    icon: Building2,
                    action: () => {
                        setOrg(oId);
                        queryClient.clear();
                        navigate('/');
                    },
                };
            });

        const baseActions = [
            {
                id: 'action-create-workflow',
                group: 'Actions',
                label: 'Create workflow',
                subtitle: 'Submit a new approval request or incident report',
                keywords: 'new approval incident form',
                shortcut: 'N W',
                icon: PlusCircle,
                action: () => navigate('/workflows/create'),
            },
            {
                id: 'action-toggle-theme',
                group: 'Actions',
                label: isDark ? 'Switch to light theme' : 'Switch to dark theme',
                subtitle: 'Toggle dark/light interface palette',
                keywords: 'theme appearance mode moon sun',
                icon: isDark ? Sun : Moon,
                action: () => toggleTheme(),
            },
            ...workspaceActions,
            {
                id: 'action-create-org',
                group: 'Actions',
                label: 'Create or join workspace',
                subtitle: 'Set up a new organization or enter an invite',
                keywords: 'workspace org onboarding switch',
                icon: Building2,
                action: () => navigate('/onboarding'),
            },
            {
                id: 'action-logout',
                group: 'Actions',
                label: 'Log out',
                subtitle: 'Sign out of your Veriflow session',
                keywords: 'sign out exit session',
                icon: LogOut,
                action: () => logout(),
            },
        ];

        const jumpTo = [
            {
                id: 'jump-overview',
                group: 'Jump to',
                label: 'Overview',
                subtitle: 'Executive operational dashboard',
                keywords: 'dashboard home summary',
                shortcut: 'G D',
                icon: LayoutDashboard,
                action: () => navigate('/'),
            },
            {
                id: 'jump-workflows',
                group: 'Jump to',
                label: 'Workflows & Approvals',
                subtitle: 'All approvals and incident requests',
                keywords: 'approvals tasks queue incidents',
                shortcut: 'G A',
                icon: SquareKanban,
                action: () => navigate('/workflows'),
            },
            {
                id: 'jump-communication',
                group: 'Jump to',
                label: 'Communication',
                subtitle: 'Team channels and direct messages',
                keywords: 'chat inbox messages dm',
                shortcut: 'G C',
                icon: MessageSquare,
                action: () => navigate('/communication'),
            },
            {
                id: 'jump-calendar',
                group: 'Jump to',
                label: 'Calendar',
                subtitle: 'Scheduled reviews and team events',
                keywords: 'schedule events meetings',
                shortcut: 'G K',
                icon: Calendar,
                action: () => navigate('/calendar'),
            },
            ...(hasRole('ADMIN', 'HR')
                ? [
                      {
                          id: 'jump-members',
                          group: 'Jump to',
                          label: 'Members & Invitations',
                          subtitle: 'Invite team members and manage access',
                          keywords: 'team users invites people',
                          icon: Users,
                          action: () => navigate('/members'),
                      },
                      {
                          id: 'jump-audit',
                          group: 'Jump to',
                          label: 'Audit Logs',
                          subtitle: 'Immutable security & compliance log',
                          keywords: 'security logs history compliance',
                          icon: ClipboardList,
                          action: () => navigate('/audit'),
                      },
                  ]
                : []),
            ...(hasRole('ADMIN')
                ? [
                      {
                          id: 'jump-roles',
                          group: 'Jump to',
                          label: 'Roles Matrix',
                          subtitle: 'Configure organization roles',
                          keywords: 'permissions rbac admin roles',
                          icon: ShieldCheck,
                          action: () => navigate('/roles'),
                      },
                  ]
                : []),
            {
                id: 'jump-settings',
                group: 'Jump to',
                label: 'Settings',
                subtitle: 'Profile, password, and active sessions',
                keywords: 'profile preferences security sessions',
                icon: Settings,
                action: () => navigate('/settings'),
            },
        ];

        return [...baseActions, ...dynamicList, ...jumpTo];
    }, [user, activeOrgId, isDark, toggleTheme, setOrg, queryClient, navigate, logout, hasRole, dynamicList]);

    const { grouped, flat } = useMemo(() => matchCommands(allCommands, query), [allCommands, query]);

    const clampedActiveIndex = flat.length > 0 ? Math.min(activeIndex, flat.length - 1) : -1;
    const activeItem = clampedActiveIndex >= 0 ? flat[clampedActiveIndex] : null;
    const activeOptionId = activeItem ? `${listboxId}-opt-${activeItem.id}` : undefined;

    useEffect(() => {
        if (clampedActiveIndex >= 0) {
            listItemRefs.current[clampedActiveIndex]?.scrollIntoView({ block: 'nearest' });
        }
    }, [clampedActiveIndex]);

    const executeItem = (item) => {
        if (!item) return;
        onClose?.();
        item.action();
    };

    const handleInputKeyDown = (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
            e.preventDefault();
            const next = computePaletteNextIndex(e.key, clampedActiveIndex, flat.length);
            setActiveIndex(next);
        } else if (e.key === 'Enter' && activeItem) {
            e.preventDefault();
            executeItem(activeItem);
        }
    };

    if (!isOpen) return null;

    let runningIndex = -1;

    return (
        <div
            className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/60 backdrop-blur-sm"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose?.();
            }}
        >
            <div
                ref={modalRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="w-full max-w-[580px] bg-card border border-line rounded-card shadow-2xl overflow-hidden text-ink"
            >
                <span id={titleId} className="sr-only">
                    Veriflow Command Palette
                </span>

                {/* Search Header */}
                <div className="flex items-center gap-3 px-4 h-[52px] border-b border-line">
                    <Search className="w-[18px] h-[18px] text-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <input
                        ref={inputRef}
                        type="text"
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded="true"
                        aria-controls={listboxId}
                        aria-activedescendant={activeOptionId}
                        aria-label="Search commands or pages"
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setActiveIndex(0);
                        }}
                        onKeyDown={handleInputKeyDown}
                        placeholder="Type a command or jump to a page..."
                        className="flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted outline-none"
                    />
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close command palette"
                        className="px-2 py-1 text-[11px] font-bold text-muted hover:text-ink border border-line rounded-chip transition-colors"
                    >
                        ESC
                    </button>
                </div>

                {/* Results Listbox */}
                <div
                    id={listboxId}
                    role="listbox"
                    aria-label="Command results"
                    className="max-h-[380px] overflow-y-auto py-2"
                >
                    {grouped.length === 0 ? (
                        <div className="py-12 px-4 text-center text-muted text-sm">
                            No matching commands for &ldquo;{query}&rdquo;
                        </div>
                    ) : (
                        grouped.map((section) => (
                            <div key={section.group} role="group" aria-label={section.group} className="mb-2 last:mb-0">
                                <div className="px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                                    {section.group}
                                </div>
                                <div>
                                    {section.items.map((item) => {
                                        runningIndex += 1;
                                        const itemIdx = runningIndex;
                                        const isActive = itemIdx === clampedActiveIndex;
                                        const IconComp = item.icon || Search;

                                        return (
                                            <button
                                                key={item.id}
                                                ref={(el) => (listItemRefs.current[itemIdx] = el)}
                                                id={`${listboxId}-opt-${item.id}`}
                                                type="button"
                                                role="option"
                                                aria-selected={isActive}
                                                onMouseEnter={() => setActiveIndex(itemIdx)}
                                                onClick={() => executeItem(item)}
                                                className={`
                                                    w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors duration-hover ease-veriflow cursor-pointer
                                                    ${isActive
                                                        ? 'bg-hover text-ink shadow-[inset_3px_0_0_0_var(--color-brand)]'
                                                        : 'text-ink hover:bg-hover/50'
                                                    }
                                                `}
                                            >
                                                <IconComp
                                                    className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-brand' : 'text-muted'}`}
                                                    strokeWidth={1.75}
                                                    aria-hidden="true"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-[14px] font-bold truncate">{item.label}</div>
                                                    {item.subtitle && (
                                                        <div className="text-[12px] text-muted truncate">{item.subtitle}</div>
                                                    )}
                                                </div>
                                                {item.shortcut && (
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        {item.shortcut.split(' ').map((k) => (
                                                            <kbd
                                                                key={k}
                                                                className="px-1.5 py-0.5 text-[11px] font-bold text-muted bg-sheet border border-line rounded-chip"
                                                            >
                                                                {k}
                                                            </kbd>
                                                        ))}
                                                    </div>
                                                )}
                                                {isActive && !item.shortcut && (
                                                    <CornerDownLeft className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Footer Shortcut Legend */}
                <div className="px-4 py-2.5 border-t border-line bg-sheet/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                    <div className="flex items-center gap-4">
                        <span>
                            <strong className="text-ink">↑↓</strong> Navigate
                        </span>
                        <span>
                            <strong className="text-ink">↵</strong> Run
                        </span>
                        <span>
                            <strong className="text-ink">Esc</strong> Close
                        </span>
                    </div>
                    <div>
                        Shortcuts: <strong className="text-ink">G then D/A/C/K</strong>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default CommandPalette;
