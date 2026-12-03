import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import useAuthStore from '../store/authStore';
import useActiveOrg from '../hooks/useActiveOrg';
import { toast } from 'react-hot-toast';
import {
    Clock,
    CheckCircle2,
    XCircle,
    Send,
    AlertTriangle,
    ArrowLeft,
} from 'lucide-react';
import CommentsPanel from '../components/CommentsPanel';
import {
    Avatar,
    Button,
    Card,
    ErrorState,
    PanelHeader,
    Pill,
    Skeleton,
} from '../components/ui';

function getStatusPillVariant(status) {
    if (status === 'APPROVED' || status === 'RESOLVED' || status === 'SUBMITTED') {
        return 'approval';
    }
    if (status === 'REJECTED' || status === 'OPEN') {
        return 'blocked';
    }
    return 'neutral';
}

const WorkflowDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user } = useAuthStore();
    const { role: userRole } = useActiveOrg();
    const [comment, setComment] = useState('');

    const {
        data: workflow,
        isLoading,
        isError,
        refetch,
    } = useQuery({
        queryKey: ['workflow', id],
        queryFn: async () => {
            const { data } = await api.get(`/workflows/${id}`);
            return data;
        },
    });

    const approveMutation = useMutation({
        mutationFn: async ({ level, action }) => {
            await api.post(`/workflows/${id}/approve`, { level, action, comment });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['workflow', id] });
            queryClient.invalidateQueries({ queryKey: ['workflows'] });
            toast.success('Action submitted successfully');
            setComment('');
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || 'Action failed');
        },
    });

    const statusMutation = useMutation({
        mutationFn: async (status) => {
            await api.patch(`/workflows/${id}/status`, { status, comment });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['workflow', id] });
            queryClient.invalidateQueries({ queryKey: ['workflows'] });
            toast.success('Status updated');
            setComment('');
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || 'Status update failed');
        },
    });

    if (isLoading) {
        return (
            <div className="max-w-5xl mx-auto space-y-6">
                <Skeleton variant="card" height="140px" />
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">
                        <Skeleton variant="card" height="180px" />
                        <Skeleton variant="card" height="240px" />
                    </div>
                    <Skeleton variant="card" height="340px" />
                </div>
            </div>
        );
    }

    if (isError || !workflow) {
        return (
            <div className="max-w-3xl mx-auto py-8">
                <ErrorState
                    title="Workflow unavailable"
                    message="We could not load this workflow. Check your workspace permissions or retry."
                    onRetry={refetch}
                />
            </div>
        );
    }

    const currentPendingStep = workflow.approvalSteps?.find((s) => s.status === 'PENDING');
    const canApprove =
        workflow.status === 'SUBMITTED' &&
        currentPendingStep &&
        (userRole === currentPendingStep.role || userRole === 'ADMIN');

    const previousFinished =
        !currentPendingStep ||
        workflow.approvalSteps
            ?.filter((s) => s.level < currentPendingStep.level)
            .every((s) => s.status === 'APPROVED');

    const finalCanApprove = Boolean(canApprove && previousFinished);

    return (
        <div className="max-w-5xl mx-auto space-y-6 animate-fade-in pb-12">
            <button
                type="button"
                onClick={() => navigate('/workflows')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to workflows
            </button>

            {/* Header Card */}
            <Card className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="space-y-2.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <Pill variant={workflow.type === 'APPROVAL' ? 'approval' : 'blocked'}>
                            {workflow.type}
                        </Pill>
                        <span className="text-muted text-xs font-mono uppercase">
                            ID #{workflow._id.slice(-8)}
                        </span>
                    </div>

                    <h1 className="text-[26px] sm:text-[32px] font-bold text-ink tracking-[-0.02em] leading-tight">
                        {workflow.title}
                    </h1>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                        <div className="flex items-center gap-2">
                            <Avatar
                                userId={workflow.createdBy?._id}
                                name={workflow.createdBy?.name || 'User'}
                                size="xs"
                            />
                            <span>
                                Requested by{' '}
                                <strong className="text-ink font-semibold">
                                    {workflow.createdBy?.name || 'Unknown'}
                                </strong>
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{new Date(workflow.createdAt).toLocaleString()}</span>
                        </div>
                    </div>
                </div>

                <div className="shrink-0">
                    <Pill
                        variant={getStatusPillVariant(workflow.status)}
                        icon={
                            workflow.status === 'APPROVED' || workflow.status === 'RESOLVED' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : workflow.status === 'REJECTED' ? (
                                <XCircle className="w-3.5 h-3.5" />
                            ) : (
                                <Clock className="w-3.5 h-3.5" />
                            )
                        }
                    >
                        {workflow.status}
                    </Pill>
                </div>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Content */}
                <div className="lg:col-span-2 space-y-6">
                    <Card>
                        <PanelHeader title="Details" />
                        <p className="text-body text-ink whitespace-pre-wrap leading-relaxed mt-3">
                            {workflow.description}
                        </p>
                    </Card>

                    {/* Activity Timeline */}
                    <Card>
                        <PanelHeader
                            title="Activity timeline"
                            meta={`${workflow.history?.length || 0} events`}
                        />
                        <div className="mt-4 space-y-5 relative before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-0.5 before:bg-line">
                            {workflow.history?.map((event, index) => (
                                <div key={index} className="relative pl-10">
                                    <div
                                        className={`absolute left-2 top-1 w-3.5 h-3.5 rounded-full border-2 bg-card z-10 ${
                                            event.action === 'APPROVED' || event.action === 'RESOLVED'
                                                ? 'border-brand'
                                                : event.action === 'REJECTED'
                                                ? 'border-coral'
                                                : 'border-muted'
                                        }`}
                                    />
                                    <div className="flex flex-wrap justify-between items-center gap-2 mb-1">
                                        <span className="font-semibold text-ink text-sm">
                                            {event.action.replace(/_/g, ' ')}
                                        </span>
                                        <span className="text-[11px] text-muted font-medium">
                                            {new Date(event.timestamp).toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 mb-1.5">
                                        <Avatar
                                            userId={event.actorId?._id}
                                            name={event.actorId?.name || 'System'}
                                            size="xs"
                                        />
                                        <span className="text-xs text-muted">
                                            {event.actorId?.name || 'System'}
                                        </span>
                                    </div>
                                    {event.comment && (
                                        <div className="bg-hover/60 px-3 py-2 rounded-row text-xs text-ink border border-line">
                                            {event.comment}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </Card>

                    <CommentsPanel workflowId={workflow._id} />
                </div>

                {/* Right Sidebar: Approval Steps Timeline + Actions */}
                <div className="space-y-6">
                    {workflow.type === 'APPROVAL' && (
                        <Card>
                            <PanelHeader
                                title="Approval steps"
                                meta={`${workflow.approvalSteps?.length || 0} levels`}
                            />
                            <ol className="mt-4 space-y-4 relative before:absolute before:left-[15px] before:top-4 before:bottom-4 before:w-0.5 before:bg-line">
                                {workflow.approvalSteps.map((step) => {
                                    const isApproved = step.status === 'APPROVED';
                                    const isRejected = step.status === 'REJECTED';
                                    return (
                                        <li key={step.level} className="relative pl-10">
                                            <span
                                                className={`absolute left-1 top-1.5 w-7 h-7 rounded-full flex items-center justify-center border ${
                                                    isApproved
                                                        ? 'bg-pill-blue-bg border-brand text-pill-blue-text'
                                                        : isRejected
                                                        ? 'bg-pill-coral-bg border-coral text-pill-coral-text'
                                                        : 'bg-card border-line text-muted'
                                                }`}
                                                aria-hidden="true"
                                            >
                                                {isApproved ? (
                                                    <CheckCircle2 className="w-4 h-4" />
                                                ) : isRejected ? (
                                                    <XCircle className="w-4 h-4" />
                                                ) : (
                                                    <Clock className="w-3.5 h-3.5" />
                                                )}
                                            </span>

                                            <div className="p-3.5 rounded-row border border-line bg-hover/40 space-y-1.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                                                        Level {step.level}
                                                    </span>
                                                    <Pill
                                                        variant={
                                                            isApproved
                                                                ? 'approval'
                                                                : isRejected
                                                                ? 'blocked'
                                                                : 'neutral'
                                                        }
                                                    >
                                                        {step.status}
                                                    </Pill>
                                                </div>

                                                <div className="text-sm font-bold text-ink">{step.role}</div>

                                                {step.approvedBy && (
                                                    <div className="flex items-center gap-2 pt-1 text-xs text-muted">
                                                        <Avatar
                                                            userId={step.approvedBy._id}
                                                            name={step.approvedBy.name || 'Approver'}
                                                            size="xs"
                                                        />
                                                        <span className="truncate">
                                                            {step.approvedBy.name} ·{' '}
                                                            {new Date(step.approvedAt).toLocaleDateString()}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ol>
                        </Card>
                    )}

                    <Card className="space-y-4">
                        <PanelHeader title="Actions" />

                        {workflow.status === 'DRAFT' && workflow.createdBy?._id === user?._id && (
                            <Button
                                type="button"
                                variant="primary"
                                className="w-full"
                                loading={statusMutation.isPending}
                                leftIcon={<Send className="w-4 h-4" strokeWidth={1.75} />}
                                onClick={() => statusMutation.mutate('SUBMITTED')}
                            >
                                Submit workflow
                            </Button>
                        )}

                        {finalCanApprove ? (
                            <div className="space-y-3">
                                <label
                                    htmlFor="approval-decision-comment"
                                    className="block text-xs font-medium text-muted"
                                >
                                    Add a decision note (optional)
                                </label>
                                <textarea
                                    id="approval-decision-comment"
                                    value={comment}
                                    onChange={(e) => setComment(e.target.value)}
                                    placeholder="Approver comments..."
                                    className="w-full bg-card border border-line rounded-row p-3 text-ink placeholder:text-muted text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 min-h-[96px]"
                                />
                                <div className="grid grid-cols-2 gap-2.5">
                                    <Button
                                        type="button"
                                        variant="danger"
                                        loading={approveMutation.isPending}
                                        leftIcon={<XCircle className="w-4 h-4" strokeWidth={1.75} />}
                                        onClick={() =>
                                            approveMutation.mutate({
                                                level: currentPendingStep.level,
                                                action: 'REJECT',
                                            })
                                        }
                                    >
                                        Reject
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="primary"
                                        loading={approveMutation.isPending}
                                        leftIcon={<CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />}
                                        onClick={() =>
                                            approveMutation.mutate({
                                                level: currentPendingStep.level,
                                                action: 'APPROVE',
                                            })
                                        }
                                    >
                                        Approve
                                    </Button>
                                </div>
                            </div>
                        ) : workflow.status === 'SUBMITTED' ||
                          workflow.status === 'OPEN' ||
                          workflow.status === 'IN_PROGRESS' ? (
                            <div className="bg-hover/60 p-3.5 rounded-row border border-line flex gap-2.5 text-xs text-muted">
                                <AlertTriangle className="w-4 h-4 text-pill-blue-text shrink-0 mt-0.5" aria-hidden="true" />
                                <span>
                                    {workflow.type === 'APPROVAL'
                                        ? `Waiting for level ${currentPendingStep?.level} (${currentPendingStep?.role}) to review.`
                                        : 'Workflow is currently being processed.'}
                                </span>
                            </div>
                        ) : (
                            <p className="text-xs text-muted text-center py-3 bg-hover/40 rounded-row border border-dashed border-line">
                                This workflow is in its final state ({workflow.status}).
                            </p>
                        )}

                        {workflow.type === 'INCIDENT' &&
                            workflow.status === 'OPEN' &&
                            (userRole === 'ADMIN' || userRole === 'MANAGER') && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    className="w-full"
                                    loading={statusMutation.isPending}
                                    onClick={() => statusMutation.mutate('IN_PROGRESS')}
                                >
                                    Mark in progress
                                </Button>
                            )}

                        {workflow.type === 'INCIDENT' &&
                            workflow.status === 'IN_PROGRESS' &&
                            (userRole === 'ADMIN' || userRole === 'MANAGER') && (
                                <Button
                                    type="button"
                                    variant="primary"
                                    className="w-full"
                                    loading={statusMutation.isPending}
                                    onClick={() => statusMutation.mutate('RESOLVED')}
                                >
                                    Resolve incident
                                </Button>
                            )}
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default WorkflowDetail;
