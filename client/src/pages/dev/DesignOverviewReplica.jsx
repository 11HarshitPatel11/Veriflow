import React, { useState } from 'react';
import {
    LayoutDashboard,
    Inbox,
    CheckCircle2,
    SquareKanban,
    ShieldCheck,
    AlertTriangle,
    MessageSquare,
    Calendar,
    ClipboardList,
    Search,
    ChevronsUpDown,
    ArrowRight,
    Send,
} from 'lucide-react';
import {
    Avatar,
    Button,
    Card,
    PanelHeader,
    Pill,
    SegmentedControl,
    ThemeToggle,
} from '../../components/ui';
import { VeriflowLogo } from '../../components/illustrations/VeriflowLogo';
import { ProjectTile } from '../../components/illustrations/ProjectTiles';
import { HeroVerifyScene } from '../../components/illustrations/HeroVerifyScene';
import { BlockerRadarSvg } from '../../components/illustrations/BlockerRadarSvg';

const NAV_ITEMS = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, active: true },
    { id: 'inbox', label: 'Inbox', icon: Inbox, badge: 4 },
    { id: 'tasks', label: 'My tasks', icon: CheckCircle2 },
    { id: 'projects', label: 'Projects', icon: SquareKanban },
    { id: 'approvals', label: 'Approvals', icon: ShieldCheck, badge: 2 },
    { id: 'incidents', label: 'Incidents', icon: AlertTriangle },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'audit', label: 'Audit', icon: ClipboardList },
];

const MOBILE_NAV_ITEMS = [
    { id: 'overview', label: 'Overview', active: true },
    { id: 'inbox', label: 'Inbox' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'approvals', label: 'Approvals' },
    { id: 'chat', label: 'Chat' },
];

const PROJECTS = [
    { id: 'web', label: 'Website revamp', tileIndex: 0 },
    { id: 'mobile', label: 'Mobile app', tileIndex: 1 },
    { id: 'ops', label: 'Ops and finance', tileIndex: 2 },
];

const NEEDS_YOU = [
    {
        id: 'approval',
        pillVariant: 'approval',
        pillLabel: 'Approval',
        avatarVariant: 4,
        avatarAlt: 'Aman',
        title: 'Server purchase, ₹84,000',
        gate: 'Gates TF-150',
        meta: 'Requested by Aman · Level 2 of 2 · Finance',
        actionLabel: 'Review',
        actionVariant: 'primary',
    },
    {
        id: 'blocked',
        pillVariant: 'blocked',
        pillLabel: 'Blocked',
        avatarVariant: 2,
        avatarAlt: 'Karan',
        title: 'TF-142 Login UI',
        meta: 'Waits on Auth API, which waits on Karan’s design handoff',
        actionLabel: 'Open radar',
        actionVariant: 'secondary',
    },
    {
        id: 'decision',
        pillVariant: 'neutral',
        pillLabel: 'Decision',
        avatarVariant: 3,
        avatarAlt: 'Neha',
        title: 'Razorpay or Stripe for payments?',
        meta: 'Raised by Neha · 6 replies · No owner yet',
        actionLabel: 'Decide',
        actionVariant: 'secondary',
    },
    {
        id: 'incident',
        pillVariant: 'approval',
        pillLabel: 'Incident',
        avatarVariant: 4,
        avatarAlt: 'Aman',
        title: 'INC-12 Checkout returns 500',
        meta: 'In progress · Aman · Open for 1h 40m',
        actionLabel: 'Join',
        actionVariant: 'secondary',
    },
];

const WORKLOAD_ROWS = [
    { name: 'Neha', avatarVariant: 3, widthPct: 100, label: '110%', colorHex: '#FF7A6B', over: true },
    { name: 'Karan', avatarVariant: 2, widthPct: 92, label: '92%', colorHex: '#2F6BFF', over: false },
    { name: 'Riya', avatarVariant: 1, widthPct: 70, label: '70%', colorHex: '#2F6BFF', over: false },
    { name: 'Aman', avatarVariant: 4, widthPct: 55, label: '55%', colorHex: '#8FB0FF', over: false },
];

const DECISIONS = [
    {
        title: 'Use MongoDB Atlas, not self-hosted',
        meta: 'Riya · 12 Nov · TF-101 · No ops owner on the team',
    },
    {
        title: 'Ship web first, mobile in Q2',
        meta: 'Riya · 3 Nov · MA-1 · Team size',
    },
];

const RANGE_OPTIONS = [
    { value: 'today', label: 'Today' },
    { value: 'week', label: 'Week' },
    { value: 'sprint', label: 'Sprint' },
];

/**
 * Pixel-faithful static React replica of docs/design/veriflow-overview-reference.html
 * Served exclusively under /dev/design/overview in development builds.
 */
export function DesignOverviewReplica() {
    const [range, setRange] = useState('today');

    return (
        <div
            data-testid="overview-replica-app"
            className="grid grid-cols-[232px_minmax(0,1fr)] max-[860px]:grid-cols-[minmax(0,1fr)] min-h-screen min-[861px]:min-h-[1040px] bg-frame text-ink font-sans text-[14px] leading-[1.45] antialiased"
        >
            {/* Sidebar (.side) */}
            <aside className="py-[22px] px-[14px] flex flex-col gap-[26px] text-frame-muted max-[860px]:hidden">
                <div className="px-[8px]">
                    <VeriflowLogo />
                </div>

                <button
                    type="button"
                    aria-label="Switch workspace"
                    className="flex items-center gap-[10px] p-[10px] border border-navy-line rounded-control bg-navy-2 text-white font-sans text-left cursor-pointer transition-colors duration-hover ease-veriflow hover:border-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame"
                >
                    <div className="w-[28px] h-[28px] rounded-[7px] bg-brand grid place-items-center font-bold text-white shrink-0">
                        P
                    </div>
                    <div>
                        <b className="block text-[14px] leading-[1.2] font-bold text-white">PixelCraft</b>
                        <small className="text-frame-muted text-[12px]">Admin · 5 members</small>
                    </div>
                    <ChevronsUpDown className="w-[18px] h-[18px] ml-auto text-frame-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </button>

                <nav aria-label="Primary" className="flex flex-col gap-[2px]">
                    {NAV_ITEMS.map((item) => {
                        const NavIcon = item.icon;
                        return (
                            <a
                                key={item.id}
                                href={`#${item.id}`}
                                onClick={(e) => e.preventDefault()}
                                aria-current={item.active ? 'page' : undefined}
                                className={`
                                    flex items-center gap-[12px] h-[40px] px-[12px] rounded-control no-underline
                                    transition-[background,color,transform] duration-hover ease-veriflow active:scale-[0.98]
                                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame
                                    ${item.active
                                        ? 'bg-nav-active-pill text-nav-active-text font-bold'
                                        : 'text-frame-muted font-medium hover:bg-navy-2 hover:text-white'
                                    }
                                `}
                            >
                                <NavIcon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                <span>{item.label}</span>
                                {item.badge !== undefined && (
                                    <em
                                        className={`ml-auto not-italic text-[12px] font-bold min-w-[20px] h-[20px] rounded-control grid place-items-center px-[6px] ${
                                            item.active ? 'bg-white/30 text-white' : 'bg-brand text-white'
                                        }`}
                                    >
                                        {item.badge}
                                    </em>
                                )}
                            </a>
                        );
                    })}
                </nav>

                <div>
                    <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-frame-label px-[12px] pb-[8px]">
                        Projects
                    </div>
                    <nav aria-label="Projects" className="flex flex-col gap-[2px]">
                        {PROJECTS.map((proj) => (
                            <a
                                key={proj.id}
                                href={`#project-${proj.id}`}
                                onClick={(e) => e.preventDefault()}
                                className="flex items-center gap-[12px] h-[40px] px-[12px] rounded-control text-frame-muted no-underline font-medium hover:bg-navy-2 hover:text-white active:scale-[0.98] transition-[background,color,transform] duration-hover ease-veriflow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame"
                            >
                                <ProjectTile index={proj.tileIndex} />
                                <span>{proj.label}</span>
                            </a>
                        ))}
                    </nav>
                </div>
            </aside>

            {/* Main Container (.main) */}
            <div className="flex flex-col min-w-0 pr-[12px] pb-[12px] max-[860px]:p-0">
                {/* Topbar (.chrome) */}
                <header className="flex items-center gap-[14px] h-[64px] pl-[12px] pr-[8px] text-frame-muted max-[860px]:h-[56px] max-[860px]:px-[16px]">
                    <div className="max-[860px]:hidden">
                        PixelCraft / <b className="text-white font-bold">Overview</b>
                    </div>

                    <button
                        type="button"
                        aria-label="Open command palette"
                        className="ml-auto flex items-center gap-[10px] w-[320px] h-[40px] px-[12px] rounded-control bg-navy-2 border border-navy-line text-frame-muted font-sans cursor-pointer transition-colors duration-hover ease-veriflow hover:border-brand-tint hover:text-white max-[860px]:w-auto max-[860px]:flex-1 max-[860px]:ml-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-frame"
                    >
                        <Search className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>Search or jump to…</span>
                        <span className="ml-auto text-[11px] font-bold border border-navy-line rounded-chip px-[6px] py-[1px] text-white">
                            Ctrl K
                        </span>
                    </button>

                    <ThemeToggle />

                    <Avatar
                        illustratedVariant={1}
                        alt="Riya, admin"
                        size="md"
                        className="border-2 border-navy-line"
                    />
                </header>

                {/* Mobile Scrolling Pill Bar (.mnav) */}
                <nav
                    aria-label="Sections"
                    className="hidden max-[860px]:flex gap-[8px] overflow-x-auto px-[16px] pt-[4px] pb-[14px] no-scrollbar"
                >
                    {MOBILE_NAV_ITEMS.map((item) => (
                        <a
                            key={item.id}
                            href={`#${item.id}`}
                            onClick={(e) => e.preventDefault()}
                            className={`flex-none h-[44px] px-[16px] flex items-center rounded-[22px] border no-underline font-bold whitespace-nowrap ${
                                item.active
                                    ? 'bg-nav-active-pill border-nav-active-pill text-nav-active-text'
                                    : 'border-navy-line text-frame-muted'
                            }`}
                        >
                            {item.label}
                        </a>
                    ))}
                </nav>

                {/* Inset Sheet (.sheet) */}
                <div className="bg-sheet border border-line rounded-sheet pt-[36px] px-[40px] pb-[44px] flex flex-col gap-[28px] flex-1 max-[1100px]:py-[32px] max-[1100px]:px-[24px] max-[860px]:rounded-t-[20px] max-[860px]:rounded-b-none max-[860px]:pt-[24px] max-[860px]:px-[16px] max-[860px]:pb-[32px]">
                    {/* Header (.head) */}
                    <div className="flex items-end gap-[24px] flex-wrap vf-rise" style={{ '--i': 0 }}>
                        <div>
                            <div className="text-[12px] font-bold tracking-[0.12em] uppercase text-muted">
                                Saturday, 28 November
                            </div>
                            <h1 className="mt-[6px] mb-0 text-[44px] font-bold tracking-[-0.035em] leading-[1] text-ink max-[860px]:text-[34px]">
                                Overview
                            </h1>
                        </div>

                        <SegmentedControl
                            ariaLabel="Range"
                            options={RANGE_OPTIONS}
                            value={range}
                            onChange={setRange}
                            className="ml-auto max-[860px]:ml-0 max-[860px]:w-full max-[860px]:[&>button]:flex-1"
                        />
                    </div>

                    {/* Grid Layout (.layout) */}
                    <div className="vf-overview-grid">
                        {/* Hero Card (.hero) */}
                        <section
                            aria-label="Summary"
                            className="vf-area-hero vf-rise relative overflow-hidden bg-brand text-white rounded-card p-[28px] max-[860px]:p-[20px] flex flex-col gap-[30px]"
                            style={{ '--i': 1 }}
                        >
                            <HeroVerifyScene />

                            <div className="relative flex items-end gap-[24px] flex-wrap">
                                <div className="text-[112px] font-bold tracking-[-0.06em] leading-[0.78] max-[860px]:text-[84px]" aria-hidden="true">
                                    4
                                </div>
                                <div>
                                    <h2 className="m-0 text-[26px] font-bold tracking-[-0.02em] leading-[1.15]">
                                        Four items need you
                                    </h2>
                                    <p className="mt-[6px] mb-0 text-[15px] max-w-[250px]">
                                        One approval waits on your sign-off. Three tasks are stuck behind one design handoff.
                                    </p>
                                    <Button
                                        variant="hero-inverse"
                                        size="lg"
                                        className="mt-[18px] ml-0 max-[860px]:w-full"
                                        rightIcon={<ArrowRight className="w-[15px] h-[15px]" strokeWidth={1.75} aria-hidden="true" />}
                                    >
                                        Review approval
                                    </Button>
                                </div>
                            </div>

                            <div className="relative grid grid-cols-3 border-t border-white/40 pt-[18px]">
                                <div className="pr-[16px]">
                                    <small className="block text-[13px] font-medium">Open tasks</small>
                                    <b className="text-[30px] max-[860px]:text-[24px] font-bold tracking-[-0.03em]">128</b>
                                </div>
                                <div className="pr-[16px] pl-[20px] max-[860px]:pl-[12px] border-l border-white/40">
                                    <small className="block text-[13px] font-medium">Blocked now</small>
                                    <b className="text-[30px] max-[860px]:text-[24px] font-bold tracking-[-0.03em]">3</b>
                                </div>
                                <div className="pr-[16px] pl-[20px] max-[860px]:pl-[12px] border-l border-white/40">
                                    <small className="block text-[13px] font-medium">Done this week</small>
                                    <b className="text-[30px] max-[860px]:text-[24px] font-bold tracking-[-0.03em]">14</b>
                                </div>
                            </div>
                        </section>

                        {/* Needs You (.card.needs) */}
                        <Card className="vf-area-needs vf-rise" style={{ '--i': 2 }} aria-label="Needs you">
                            <PanelHeader title="Needs you" meta="Most urgent first" />
                            <div>
                                {NEEDS_YOU.map((item, idx) => (
                                    <div
                                        key={item.id}
                                        className={`grid grid-cols-[92px_minmax(0,1fr)_auto] gap-[16px] items-center py-[16px] px-[12px] -mx-[12px] rounded-control transition-colors duration-hover ease-veriflow hover:bg-hover max-[860px]:grid-cols-[minmax(0,1fr)] max-[860px]:gap-[8px] ${
                                            idx === 0 ? '' : 'border-t border-line'
                                        }`}
                                    >
                                        <Pill variant={item.pillVariant} className="justify-self-start">
                                            {item.pillLabel}
                                        </Pill>

                                        <div className="flex gap-[12px] items-start min-w-0">
                                            <Avatar illustratedVariant={item.avatarVariant} alt={item.avatarAlt} size="md" />
                                            <div>
                                                <b className="block text-[15px] leading-[1.3] font-bold">
                                                    {item.title}
                                                    {item.gate && (
                                                        <span className="text-[11px] font-bold text-gate-text border border-gate-border rounded-chip px-[6px] ml-[8px] align-[2px] whitespace-nowrap">
                                                            {item.gate}
                                                        </span>
                                                    )}
                                                </b>
                                                <span className="text-muted text-[13px]">{item.meta}</span>
                                            </div>
                                        </div>

                                        <Button
                                            variant={item.actionVariant}
                                            size="sm"
                                            className="max-[860px]:w-full max-[860px]:h-[44px]"
                                        >
                                            {item.actionLabel}
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </Card>

                        {/* Blocker Radar (.radar) */}
                        <section
                            aria-label="Blocker Radar"
                            className="vf-area-radar vf-rise bg-radar-bg border border-line text-white rounded-card p-[24px] max-[860px]:p-[20px] flex flex-col min-w-0"
                            style={{ '--i': 2 }}
                        >
                            <PanelHeader
                                title="Blocker Radar"
                                titleClassName="!text-frame-muted"
                                metaClassName="!text-frame-muted"
                                meta={
                                    <>
                                        <span className="w-[8px] h-[8px] rounded-full bg-brand-tint vf-live-ping inline-block" />
                                        Live · Website revamp
                                    </>
                                }
                            />

                            <BlockerRadarSvg />

                            <div className="flex flex-wrap gap-y-[8px] gap-x-[20px] text-frame-muted text-[12px] mt-[8px] mb-[18px]">
                                <span>
                                    <i className="inline-block w-[8px] h-[8px] rounded-full mr-[8px] bg-coral" />
                                    Blocked chain
                                </span>
                                <span>
                                    <i className="inline-block w-[8px] h-[8px] rounded-full mr-[8px] bg-[#BFD3FF]" />
                                    Flowing
                                </span>
                                <span>
                                    <i className="inline-block w-[8px] h-[8px] rounded-full mr-[8px] bg-brand shadow-[0_0_0_2px_#fff]" />
                                    You
                                </span>
                            </div>

                            <div className="mt-auto bg-navy-2 border border-navy-line rounded-row p-[16px] flex items-center gap-[16px] flex-wrap">
                                <Avatar illustratedVariant={2} alt="Karan" size="md" />
                                <div>
                                    <b className="block text-[15px] leading-[1.3] font-bold">3 tasks, about 3 days late</b>
                                    <span className="text-frame-muted text-[13px]">Unblock TF-139 to free the chain</span>
                                </div>
                                <Button
                                    variant="primary"
                                    size="sm"
                                    className="ml-auto max-[860px]:ml-0 max-[860px]:w-full max-[860px]:h-[44px]"
                                    leftIcon={<Send className="w-[15px] h-[15px]" strokeWidth={1.75} aria-hidden="true" />}
                                >
                                    Message Karan
                                </Button>
                            </div>
                        </section>

                        {/* Workload (.card.work) */}
                        <Card className="vf-area-work vf-rise" style={{ '--i': 3 }} aria-label="Workload">
                            <PanelHeader title="Workload" meta="Share of weekly capacity" />
                            <div>
                                {WORKLOAD_ROWS.map((row) => (
                                    <div
                                        key={row.name}
                                        className="grid grid-cols-[92px_minmax(0,1fr)_44px] gap-[16px] items-center h-[40px]"
                                    >
                                        <span className="flex items-center gap-[8px]">
                                            <Avatar illustratedVariant={row.avatarVariant} size="xs" alt="" aria-hidden="true" />
                                            <span>{row.name}</span>
                                        </span>
                                        <div className="h-[8px] rounded-chip bg-track overflow-hidden">
                                            <div
                                                className="h-[8px] rounded-chip vf-grow"
                                                style={{ width: `${row.widthPct}%`, backgroundColor: row.colorHex }}
                                            />
                                        </div>
                                        <span
                                            className={`font-bold text-right ${
                                                row.over ? 'text-over-capacity' : 'text-ink'
                                            }`}
                                        >
                                            {row.label}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <p className="text-muted text-[13px] mt-[12px] mb-0">
                                Neha is over capacity. Aman has room for TF-148.
                            </p>
                        </Card>

                        {/* Decision Log (.card.dec) */}
                        <Card className="vf-area-dec vf-rise" style={{ '--i': 3 }} aria-label="Decision log">
                            <PanelHeader title="Decision log" meta="Searchable" />
                            <div>
                                {DECISIONS.map((dec, idx) => (
                                    <div
                                        key={dec.title}
                                        className={idx === 0 ? 'pt-[8px] pb-[16px]' : 'py-[16px] border-t border-line'}
                                    >
                                        <b className="block text-[15px] mb-[2px] font-bold">{dec.title}</b>
                                        <span className="text-muted text-[13px]">{dec.meta}</span>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default DesignOverviewReplica;
