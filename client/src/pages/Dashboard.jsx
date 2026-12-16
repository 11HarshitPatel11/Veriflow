import React, { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import {
    ArrowRight,
    FileCheck,
    AlertCircle,
    Users,
    CheckCircle2,
    Plus,
    Mail,
} from 'lucide-react';
import api from '../services/api';
import useAuthStore from '../store/authStore';
import useActiveOrg from '../hooks/useActiveOrg';
import { computeOverviewMetrics, computeTaskHealthSummary } from '../utils/overviewMetrics';
import {
    Avatar,
    Button,
    Card,
    EmptyState,
    ErrorState,
    Input,
    Modal,
    PanelHeader,
    Pill,
    SegmentedControl,
    Select,
    Skeleton,
} from '../components/ui';
import { HeroVerifyScene } from '../components/illustrations/HeroVerifyScene';
import { BlockerRadarPanel } from '../components/taskflow/BlockerRadarPanel';
import {
    useOrgTasksQuery,
    useProjectsQuery,
    useWorkloadQuery,
} from '../services/tasks.api';

const RANGE_OPTIONS = [
    { value: 'today', label: 'Today' },
    { value: 'week', label: 'This week' },
    { value: 'all', label: 'All' },
];

const INVITE_ROLE_OPTIONS = [
    { value: 'EMPLOYEE', label: 'Employee' },
    { value: 'MANAGER', label: 'Manager' },
    { value: 'HR', label: 'HR' },
    { value: 'ADMIN', label: 'Admin' },
];

export const Dashboard = () => {
    const navigate = useNavigate();
    const { user, orgId } = useAuthStore();
    const { role: userRole, hasRole } = useActiveOrg();

    const [range, setRange] = useState('all');
    const [isInviteOpen, setIsInviteOpen] = useState(false);
    const [inviteLoading, setInviteLoading] = useState(false);
    const [inviteError, setInviteError] = useState('');
    const [inviteForm, setInviteForm] = useState({ email: '', role: 'EMPLOYEE' });

    const [afterFirstPaint, setAfterFirstPaint] = useState(false);

    useEffect(() => {
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
            const rafId = window.requestAnimationFrame(() => setAfterFirstPaint(true));
            return () => window.cancelAnimationFrame(rafId);
        }
        setAfterFirstPaint(true);
        return undefined;
    }, []);

    const { data: workflows, isLoading, isError, refetch } = useQuery({
        queryKey: ['workflows', orgId],
        queryFn: async () => {
            const { data } = await api.get('/workflows');
            return data;
        },
        staleTime: 30_000,
    });

    const { data: projects = [] } = useProjectsQuery('active');
    const mostActiveProject = useMemo(() => {
        if (!projects.length) return null;
        return [...projects].sort((a, b) => (b.taskCounter || 0) - (a.taskCounter || 0))[0];
    }, [projects]);

    const { data: orgTasksData } = useOrgTasksQuery({ limit: 100 });
    const { data: workloadData, isLoading: workloadLoading } = useWorkloadQuery(undefined, {
        enabled: afterFirstPaint,
    });
    const { data: orgUsers = [] } = useQuery({
        queryKey: ['org-users', orgId],
        queryFn: async () => {
            const { data } = await api.get('/auth/users');
            return data.users || data.data?.users || [];
        },
        enabled: Boolean(orgId) && afterFirstPaint,
        staleTime: 5 * 60_000,
    });

    const activeProjectTasks = useMemo(() => {
        if (!mostActiveProject || !orgTasksData?.tasks) return [];
        const pid = String(mostActiveProject._id);
        return orgTasksData.tasks.filter((t) => String(t.projectId) === pid);
    }, [mostActiveProject, orgTasksData]);

    const decisionTasks = useMemo(() => {
        return activeProjectTasks.filter((t) => t.isDecision).slice(0, 3);
    }, [activeProjectTasks]);

    const metrics = useMemo(
        () => computeOverviewMetrics(workflows, user, userRole, range),
        [workflows, user, userRole, range]
    );

    const gatedWorkflowIds = useMemo(() => {
        const list = orgTasksData?.tasks || [];
        return new Set(
            list
                .filter((t) => t.gate?.workflowId && !t.gate?.resolvedAt)
                .map((t) => String(t.gate.workflowId))
        );
    }, [orgTasksData]);

    const healthSummary = useMemo(
        () => computeTaskHealthSummary(orgTasksData?.tasks || []),
        [orgTasksData]
    );

    const todayLabel = useMemo(() => {
        return new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
        });
    }, []);

    const handleInviteSubmit = async (e) => {
        e.preventDefault();
        setInviteError('');

        const activeOrgId = orgId || localStorage.getItem('orgId');
        if (!activeOrgId) {
            setInviteError('No active workspace selected.');
            return;
        }
        if (!inviteForm.email.trim()) {
            setInviteError('Please enter a valid work email address.');
            return;
        }

        setInviteLoading(true);
        try {
            await api.post(`/orgs/${activeOrgId}/invite`, {
                email: inviteForm.email.trim(),
                role: inviteForm.role,
            });
            toast.success('Invitation sent successfully!');
            setIsInviteOpen(false);
            setInviteForm({ email: '', role: 'EMPLOYEE' });
        } catch (error) {
            setInviteError(error.response?.data?.message || 'Failed to send invitation');
        } finally {
            setInviteLoading(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex flex-col gap-[28px]">
                <div className="flex items-end justify-between gap-6 flex-wrap">
                    <div className="space-y-2">
                        <Skeleton variant="text" width={180} />
                        <Skeleton variant="row" width={240} height={44} />
                    </div>
                    <Skeleton variant="row" width={240} height={44} />
                </div>
                <Skeleton variant="card" height={280} />
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <Skeleton variant="card" height={320} className="lg:col-span-2" />
                    <Skeleton variant="card" height={320} />
                </div>
            </div>
        );
    }

    if (isError) {
        return (
            <div className="flex flex-col gap-[28px]">
                <div>
                    <div className="text-[12px] font-bold tracking-[0.12em] uppercase text-muted">
                        {todayLabel}
                    </div>
                    <h1 className="mt-[6px] mb-0 text-[44px] max-[860px]:text-[34px] font-bold tracking-[-0.035em] leading-[1] text-ink">
                        Overview
                    </h1>
                </div>
                <ErrorState
                    title="Unable to load overview data"
                    message="We couldn't fetch your organization's workflows and approvals right now."
                    onRetry={() => refetch()}
                />
            </div>
        );
    }

    const { needsYou, pendingApprovals, assignedIncidents, stats } = metrics;
    const hasPending = needsYou.length > 0;
    const firstItem = needsYou[0];
    const recentWorkflows = Array.isArray(workflows) ? workflows.slice(0, 6) : [];
    const canInvite = hasRole('ADMIN', 'HR');

    return (
        <div className="flex flex-col gap-[28px] text-ink">
            {/* Page Header */}
            <div className="flex items-end gap-[24px] flex-wrap vf-rise" style={{ '--i': 0 }}>
                <div>
                    <div className="text-[12px] font-bold tracking-[0.12em] uppercase text-muted">
                        {todayLabel}
                    </div>
                    <h1 className="mt-[6px] mb-0 text-[44px] max-[860px]:text-[34px] font-bold tracking-[-0.035em] leading-[1] text-ink">
                        Overview
                    </h1>
                </div>

                <SegmentedControl
                    ariaLabel="Metrics range"
                    options={RANGE_OPTIONS}
                    value={range}
                    onChange={setRange}
                    className="ml-auto max-[860px]:ml-0 max-[860px]:w-full max-[860px]:[&>button]:flex-1"
                />
            </div>

            {/* Blue Hero Summary Block */}
            <section
                aria-label="Summary"
                className="vf-rise relative overflow-hidden bg-brand text-white rounded-card p-[28px] max-[860px]:p-[20px] flex flex-col gap-[30px]"
                style={{ '--i': 1 }}
            >
                <HeroVerifyScene />

                <div className="relative flex items-end gap-[24px] flex-wrap">
                    {hasPending ? (
                        <div className="text-[112px] font-bold tracking-[-0.06em] leading-[0.78] max-[860px]:text-[84px]" aria-hidden="true">
                            {needsYou.length}
                        </div>
                    ) : (
                        <div className="w-[76px] h-[76px] rounded-[20px] bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-10 h-10 text-white" strokeWidth={2} aria-hidden="true" />
                        </div>
                    )}

                    <div>
                        <h2 className="m-0 text-[26px] font-bold tracking-[-0.02em] leading-[1.15]">
                            {hasPending
                                ? `${needsYou.length} ${needsYou.length === 1 ? 'item needs' : 'items need'} you`
                                : 'All clear'}
                        </h2>
                        <p className="mt-[6px] mb-0 text-[15px] max-w-[300px] text-white">
                            {hasPending
                                ? `${pendingApprovals.length} pending approval${pendingApprovals.length === 1 ? '' : 's'} for your role · ${assignedIncidents.length} assigned open incident${assignedIncidents.length === 1 ? '' : 's'}.`
                                : 'No approvals wait on your sign-off and no open incidents are assigned to you.'}
                        </p>

                        <Link
                            to={hasPending ? `/workflows/${firstItem.workflow._id}` : '/workflows/create'}
                            className="inline-block mt-[18px] no-underline max-[860px]:w-full"
                        >
                            <Button
                                variant="hero-inverse"
                                size="lg"
                                className="max-[860px]:w-full"
                                rightIcon={<ArrowRight className="w-[15px] h-[15px]" strokeWidth={1.75} aria-hidden="true" />}
                            >
                                {hasPending
                                    ? firstItem.workflow.type === 'APPROVAL'
                                        ? 'Review approval'
                                        : 'Inspect incident'
                                    : 'New workflow'}
                            </Button>
                        </Link>
                    </div>
                </div>

                {/* Real Counts Ledger */}
                <div className="relative grid grid-cols-3 border-t border-white/40 pt-[18px]">
                    <div className="pr-[16px]">
                        <small className="block text-[13px] font-medium text-white">Open workflows</small>
                        <b className="text-[30px] max-[860px]:text-[24px] font-bold tracking-[-0.03em]">
                            {stats.openCount}
                        </b>
                    </div>
                    <div className="pr-[16px] pl-[20px] max-[860px]:pl-[12px] border-l border-white/40">
                        <small className="block text-[13px] font-medium text-white">Attention / Rejected</small>
                        <b className="text-[30px] max-[860px]:text-[24px] font-bold tracking-[-0.03em]">
                            {stats.rejectedOrIncidentOpen}
                        </b>
                    </div>
                    <div className="pr-[16px] pl-[20px] max-[860px]:pl-[12px] border-l border-white/40">
                        <small className="block text-[13px] font-medium text-white">Completed</small>
                        <b className="text-[30px] max-[860px]:text-[24px] font-bold tracking-[-0.03em]">
                            {stats.completedCount}
                        </b>
                    </div>
                </div>

                {/* Task Health Strip */}
                <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-white/25 pt-[14px] text-[13px] text-white">
                    <span className="font-bold uppercase tracking-[0.08em] text-[11px] text-white/90">
                        Task Health
                    </span>
                    {healthSummary.total > 0 &&
                    healthSummary.warning === 0 &&
                    healthSummary.critical === 0 ? (
                        <span className="inline-flex items-center gap-2 font-semibold">
                            <span className="w-2 h-2 rounded-full bg-health-good" aria-hidden="true" />
                            All tasks healthy ({healthSummary.healthy})
                        </span>
                    ) : (
                        <div className="flex flex-wrap items-center gap-4 tabular-nums">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-health-good" aria-hidden="true" />
                                <b>{healthSummary.healthy}</b> healthy
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-health-warn" aria-hidden="true" />
                                <b>{healthSummary.warning}</b> watch
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-coral" aria-hidden="true" />
                                <b>{healthSummary.critical}</b> critical
                            </span>
                        </div>
                    )}
                </div>
            </section>

            {/* Needs You Section (Real Data Only) */}
            <Card className="vf-rise" style={{ '--i': 2 }} aria-label="Needs you">
                <PanelHeader
                    title="Needs you"
                    meta={hasPending ? `${needsYou.length} actionable` : 'All clear'}
                />

                {!hasPending ? (
                    <EmptyState
                        variant="approvals"
                        title="All clear"
                        description="You have no pending approvals for your role or open incidents assigned to you."
                        actionLabel="View Workflows"
                        onAction={() => navigate('/workflows')}
                    />
                ) : (
                    <div>
                        {needsYou.map(({ workflow, nextStep }, idx) => {
                            const creatorName = workflow.createdBy?.name || 'Team member';
                            const creatorId = workflow.createdBy?._id || creatorName;
                            const isApproval = workflow.type === 'APPROVAL';
                            return (
                                <div
                                    key={workflow._id}
                                    className={`grid grid-cols-[92px_minmax(0,1fr)_auto] gap-[16px] items-center py-[16px] px-[12px] -mx-[12px] rounded-control transition-colors duration-hover ease-veriflow hover:bg-hover max-[860px]:grid-cols-[minmax(0,1fr)] max-[860px]:gap-[8px] ${
                                        idx === 0 ? '' : 'border-t border-line'
                                    }`}
                                >
                                    <div className="flex items-center gap-1.5 justify-self-start flex-wrap">
                                        <Pill variant={isApproval ? 'approval' : 'blocked'}>
                                            {isApproval ? 'Approval' : 'Incident'}
                                        </Pill>
                                        {isApproval && gatedWorkflowIds.has(String(workflow._id)) && (
                                            <Pill variant="approval">Gate</Pill>
                                        )}
                                    </div>

                                    <div className="flex gap-[12px] items-start min-w-0">
                                        <Avatar
                                            src={workflow.createdBy?.avatar}
                                            userId={creatorId}
                                            name={creatorName}
                                            size="md"
                                        />
                                        <div className="min-w-0">
                                            <b className="block text-[15px] leading-[1.3] font-bold text-ink truncate">
                                                {workflow.title}
                                                {nextStep && (
                                                    <span className="text-[11px] font-bold text-gate-text border border-gate-border rounded-chip px-[6px] ml-[8px] align-[2px] whitespace-nowrap">
                                                        Level {nextStep.level}
                                                    </span>
                                                )}
                                            </b>
                                            <span className="text-muted text-[13px] block truncate">
                                                {isApproval
                                                    ? `Requested by ${creatorName} · Role: ${nextStep?.role}`
                                                    : `Assigned incident · ${workflow.status} · Created by ${creatorName}`}
                                            </span>
                                        </div>
                                    </div>

                                    <Link to={`/workflows/${workflow._id}`} className="no-underline max-[860px]:w-full">
                                        <Button
                                            variant={idx === 0 ? 'primary' : 'secondary'}
                                            size="sm"
                                            className="max-[860px]:w-full max-[860px]:h-[44px]"
                                        >
                                            {isApproval ? 'Review' : 'Inspect'}
                                        </Button>
                                    </Link>
                                </div>
                            );
                        })}
                    </div>
                )}
            </Card>

            {/* Organization Recent Activity & Workspace Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-[24px] vf-rise" style={{ '--i': 3 }}>
                <Card className="lg:col-span-2" aria-label="Recent organization workflows">
                    <PanelHeader
                        title="Recent workflows"
                        meta={
                            <Link to="/workflows" className="text-pill-blue-text font-bold hover:underline no-underline">
                                View all ({stats.totalCount})
                            </Link>
                        }
                    />

                    {recentWorkflows.length === 0 ? (
                        <EmptyState
                            variant="results"
                            title="No workflows yet"
                            description="Start by creating an approval request or logging an operational incident."
                            actionLabel="Create Workflow"
                            onAction={() => navigate('/workflows/create')}
                        />
                    ) : (
                        <div>
                            {recentWorkflows.map((wf, idx) => {
                                const creatorName = wf.createdBy?.name || 'Team member';
                                const creatorId = wf.createdBy?._id || creatorName;
                                const pillVariant =
                                    wf.status === 'APPROVED' || wf.status === 'RESOLVED'
                                        ? 'approval'
                                        : wf.status === 'REJECTED'
                                        ? 'blocked'
                                        : 'neutral';

                                return (
                                    <Link
                                        key={wf._id}
                                        to={`/workflows/${wf._id}`}
                                        className={`flex items-center gap-[12px] py-[14px] px-[12px] -mx-[12px] rounded-control hover:bg-hover transition-colors no-underline group ${
                                            idx === 0 ? '' : 'border-t border-line'
                                        }`}
                                    >
                                        <Avatar
                                            src={wf.createdBy?.avatar}
                                            userId={creatorId}
                                            name={creatorName}
                                            size="md"
                                        />
                                        <div className="flex-1 min-w-0">
                                            <b className="block text-[15px] leading-[1.3] font-bold text-ink group-hover:text-brand transition-colors truncate">
                                                {wf.title}
                                            </b>
                                            <span className="text-[13px] text-muted flex items-center gap-1.5 mt-0.5 truncate">
                                                {wf.type === 'APPROVAL' ? (
                                                    <FileCheck className="w-3.5 h-3.5 text-brand shrink-0" />
                                                ) : (
                                                    <AlertCircle className="w-3.5 h-3.5 text-coral shrink-0" />
                                                )}
                                                <span>
                                                    {creatorName} · {new Date(wf.createdAt).toLocaleDateString()}
                                                </span>
                                            </span>
                                        </div>
                                        <Pill variant={pillVariant}>{wf.status}</Pill>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </Card>

                <Card aria-label="Workspace actions" className="flex flex-col gap-4">
                    <PanelHeader title="Quick actions" />

                    <Link to="/workflows/create" className="no-underline">
                        <Button variant="primary" size="lg" className="w-full" leftIcon={<Plus className="w-4 h-4" />}>
                            New workflow
                        </Button>
                    </Link>

                    {canInvite && (
                        <Button
                            variant="secondary"
                            size="lg"
                            className="w-full"
                            leftIcon={<Users className="w-4 h-4" />}
                            onClick={() => {
                                setInviteError('');
                                setIsInviteOpen(true);
                            }}
                        >
                            Invite team member
                        </Button>
                    )}

                    <div className="mt-auto p-4 rounded-row bg-hover/50 border border-line">
                        <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-muted mb-1">
                            Keyboard Shortcuts
                        </div>
                        <p className="text-[13px] text-muted m-0">
                            Press <strong className="text-ink">Ctrl/Cmd + K</strong> to open the command palette or{' '}
                            <strong className="text-ink">G</strong> then <strong className="text-ink">A / C / K</strong> to jump.
                        </p>
                    </div>
                </Card>
            </div>

            {/* TaskFlow Overview Panels: Blocker Radar, Workload & Decision Log */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                {mostActiveProject ? (
                    <BlockerRadarPanel
                        projectId={mostActiveProject._id}
                        projectKey={mostActiveProject.key}
                        projectName={mostActiveProject.name}
                        tasks={activeProjectTasks}
                        orgUsers={orgUsers}
                        compact
                        enabled={afterFirstPaint}
                        onSelectTask={(node) =>
                            navigate(
                                `/projects/${mostActiveProject._id}?task=${mostActiveProject.key}-${node.number}`
                            )
                        }
                    />
                ) : (
                    <section
                        aria-label="Blocker Radar"
                        className="bg-radar-bg border border-line text-white rounded-card p-[24px]"
                    >
                        <PanelHeader
                            title="Blocker Radar"
                            titleClassName="!text-frame-muted"
                            metaClassName="!text-frame-muted"
                            meta="TaskFlow"
                        />
                        <EmptyState
                            variant="results"
                            title="No projects yet"
                            description="Create a project to monitor blocked dependency chains."
                            action={
                                <Link to="/projects/new" className="no-underline">
                                    <Button variant="primary" size="sm">
                                        New project
                                    </Button>
                                </Link>
                            }
                        />
                    </section>
                )}

                <div className="space-y-6">
                    <Card aria-label="Workload">
                        <PanelHeader title="Workload" meta="Share of weekly capacity" />
                        {workloadLoading ? (
                            <Skeleton className="h-28 w-full" />
                        ) : !(workloadData?.members?.length > 0) ? (
                            <EmptyState
                                variant="results"
                                title="No workload data"
                                description="Assign estimated tasks to team members to track capacity."
                            />
                        ) : (
                            <div className="space-y-1">
                                {workloadData.members.slice(0, 5).map((row) => (
                                    <div
                                        key={row.userId}
                                        className="grid grid-cols-[110px_minmax(0,1fr)_52px] gap-[12px] items-center h-[40px]"
                                    >
                                        <span className="flex items-center gap-[8px] min-w-0">
                                            <Avatar
                                                userId={row.userId}
                                                alt={row.name}
                                                size="xs"
                                            />
                                            <span className="truncate text-body text-ink">
                                                {row.name}
                                            </span>
                                        </span>
                                        <div className="h-[8px] rounded-chip bg-track overflow-hidden">
                                            <div
                                                className={`h-[8px] rounded-chip vf-grow ${
                                                    row.overCapacity ? 'bg-coral' : 'bg-brand'
                                                }`}
                                                style={{
                                                    width: `${Math.min(100, row.loadPercent)}%`,
                                                }}
                                            />
                                        </div>
                                        <span
                                            className={`font-bold text-right text-body ${
                                                row.overCapacity
                                                    ? 'text-over-capacity'
                                                    : 'text-ink'
                                            }`}
                                        >
                                            {row.loadPercent}%
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>

                    <Card aria-label="Decision log">
                        <PanelHeader
                            title="Decision log"
                            meta={mostActiveProject ? mostActiveProject.key : 'Pinned tasks'}
                        />
                        {!(decisionTasks.length > 0) ? (
                            <EmptyState
                                variant="results"
                                title="No pinned decisions"
                                description="Pin key tasks as decisions inside any task detail drawer."
                            />
                        ) : (
                            <div>
                                {decisionTasks.map((dec, idx) => (
                                    <Link
                                        key={dec._id}
                                        to={`/projects/${dec.projectId}?task=${mostActiveProject?.key || 'TF'}-${dec.number}`}
                                        className={`block py-[12px] no-underline group ${
                                            idx === 0 ? 'pt-[4px]' : 'border-t border-line'
                                        }`}
                                    >
                                        <b className="block text-[15px] mb-[2px] font-bold text-ink group-hover:text-brand transition-colors">
                                            {dec.title}
                                        </b>
                                        <span className="text-muted text-[13px]">
                                            {mostActiveProject?.key || 'TF'}-{dec.number} ·{' '}
                                            {new Date(dec.updatedAt).toLocaleDateString()}
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>
            </div>

            {/* Invite Member Modal */}
            <Modal
                isOpen={isInviteOpen}
                onClose={() => setIsInviteOpen(false)}
                title="Invite team member"
                description="Send an organization invitation link via email."
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setIsInviteOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="overview-invite-form"
                            variant="primary"
                            loading={inviteLoading}
                        >
                            Send invitation
                        </Button>
                    </>
                }
            >
                <form id="overview-invite-form" onSubmit={handleInviteSubmit} className="space-y-4">
                    {inviteError && (
                        <div
                            role="alert"
                            aria-live="polite"
                            className="p-3 rounded-control bg-pill-coral-bg text-pill-coral-text text-sm font-medium"
                        >
                            {inviteError}
                        </div>
                    )}
                    <Input
                        label="Work Email"
                        type="email"
                        required
                        leftIcon={<Mail className="w-4 h-4" />}
                        placeholder="colleague@company.com"
                        value={inviteForm.email}
                        onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                    />
                    <Select
                        label="Role"
                        options={INVITE_ROLE_OPTIONS}
                        value={inviteForm.role}
                        onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                    />
                </form>
            </Modal>
        </div>
    );
};

export default Dashboard;
