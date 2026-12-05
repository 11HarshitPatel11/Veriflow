import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertOctagon, CheckCircle2, Link2, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import {
    useAddBlockerMutation,
    useAddTaskGateMutation,
    useDeleteTaskMutation,
    useMoveTaskMutation,
    useRemoveBlockerMutation,
    useRemoveTaskGateMutation,
    useTaskQuery,
    useTasksQuery,
    useUpdateTaskMutation,
    useWorkloadQuery,
} from '../../services/tasks.api';
import useActiveOrg from '../../hooks/useActiveOrg';
import { Avatar, Button, Modal, Pill, SegmentedControl, Select, Skeleton } from '../ui';
import CommentsPanel from '../CommentsPanel';
import { GateBadge } from './GateBadge';

const STATUS_OPTIONS = [
    { value: 'backlog', label: 'Backlog' },
    { value: 'todo', label: 'Todo' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'in_review', label: 'In Review' },
    { value: 'done', label: 'Done' },
    { value: 'canceled', label: 'Canceled' },
];

function TaskDetailBody({
    task,
    projectId,
    projectKey,
    orgUsers,
    allProjectTasks,
    workloadMembers,
    canArchive,
    onClose,
    onSelectTask,
}) {
    const updateTask = useUpdateTaskMutation(projectId);
    const moveTask = useMoveTaskMutation(projectId);
    const addBlocker = useAddBlockerMutation(projectId);
    const removeBlocker = useRemoveBlockerMutation(projectId);
    const addGate = useAddTaskGateMutation(projectId);
    const removeGate = useRemoveTaskGateMutation(projectId);
    const deleteTask = useDeleteTaskMutation(projectId);

    const [title, setTitle] = useState(task.title || '');
    const [description, setDescription] = useState(task.description || '');
    const [labelsInput, setLabelsInput] = useState((task.labels || []).join(', '));
    const [estimateInput, setEstimateInput] = useState(String(task.estimateHours ?? 0));
    const [selectedBlockerId, setSelectedBlockerId] = useState('');
    const [isAddingGate, setIsAddingGate] = useState(false);
    const [selectedGateWorkflowId, setSelectedGateWorkflowId] = useState('');
    const [isArchiveOpen, setIsArchiveOpen] = useState(false);

    const { data: approvalWorkflows = [] } = useQuery({
        queryKey: ['workflows', 'approval-gates'],
        queryFn: async () => {
            const { data } = await api.get('/workflows?type=APPROVAL');
            return Array.isArray(data) ? data : data.workflows || [];
        },
        enabled: Boolean(task.gate?.workflowId || isAddingGate),
    });

    const linkedWorkflow = useMemo(
        () => approvalWorkflows.find((w) => w._id === task.gate?.workflowId),
        [approvalWorkflows, task.gate?.workflowId]
    );
    const submittedApprovalWorkflows = useMemo(
        () => approvalWorkflows.filter((w) => w.status === 'SUBMITTED'),
        [approvalWorkflows]
    );

    const loadByUser = useMemo(
        () => new Map(workloadMembers.map((m) => [m.userId, m])),
        [workloadMembers]
    );
    const taskById = useMemo(
        () => new Map(allProjectTasks.map((t) => [t._id, t])),
        [allProjectTasks]
    );

    const candidateBlockers = useMemo(() => {
        const existing = new Set(task.blockedBy || []);
        return allProjectTasks.filter((t) => t._id !== task._id && !existing.has(t._id));
    }, [allProjectTasks, task._id, task.blockedBy]);

    const handlePatch = async (payload, successMsg = 'Saved') => {
        try {
            await updateTask.mutateAsync({ id: task._id, payload });
            if (successMsg) toast.success(successMsg);
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to update task');
        }
    };

    const handleStatusChange = (toStatus) => {
        if (toStatus === task.status) return;
        moveTask.mutate({
            taskId: task._id,
            toStatus,
            expectedVersion: task.version || 1,
        });
    };

    const handleAddBlocker = async () => {
        if (!selectedBlockerId) return;
        try {
            await addBlocker.mutateAsync({
                taskId: task._id,
                blockerId: selectedBlockerId,
            });
            setSelectedBlockerId('');
            toast.success('Blocker linked');
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Could not add blocker');
        }
    };

    const handleRemoveBlocker = async (blockerId) => {
        try {
            await removeBlocker.mutateAsync({ taskId: task._id, blockerId });
            toast.success('Blocker removed');
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Could not remove blocker');
        }
    };

    const handleArchive = async () => {
        try {
            await deleteTask.mutateAsync(task._id);
            toast.success('Task archived');
            setIsArchiveOpen(false);
            onClose();
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Could not archive task');
        }
    };

    return (
        <div className="space-y-6">
            {task.isBlocked && (
                <div
                    role="status"
                    className="rounded-row border border-pill-coral-text/30 bg-pill-coral-bg text-pill-coral-text px-3.5 py-2.5 flex items-center gap-2 text-body font-semibold"
                >
                    <AlertOctagon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                        Blocked by open dependencies
                        {task.blockedForHours ? ` · ${task.blockedForHours}h` : ''}
                    </span>
                </div>
            )}

            {/* Health Score Breakdown */}
            {task.healthScore && task.healthScore.score < 100 && (
                <div className="p-3 rounded-row bg-hover border border-line space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                            Health Score
                        </span>
                        <Pill variant={task.healthScore.score < 70 ? 'blocked' : 'neutral'}>
                            {task.healthScore.score}/100
                        </Pill>
                    </div>
                    {Array.isArray(task.healthScore.reasons) && task.healthScore.reasons.length > 0 && (
                        <ul className="list-disc list-inside text-[12px] text-muted space-y-0.5">
                            {task.healthScore.reasons.map((reason) => (
                                <li key={reason}>{reason}</li>
                            ))}
                        </ul>
                    )}
                </div>
            )}

            {/* Inline Editable Title */}
            <div>
                <label className="sr-only" htmlFor="task-detail-title">
                    Task title
                </label>
                <input
                    id="task-detail-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onBlur={() => {
                        if (title.trim() && title.trim() !== task.title) {
                            handlePatch({ title: title.trim() });
                        }
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    className="w-full text-[20px] font-bold text-ink bg-transparent border border-transparent hover:border-line focus:border-brand rounded-control px-2 py-1 focus:outline-none"
                />
            </div>

            {/* Status SegmentedControl */}
            <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                    Status
                </div>
                <div className="overflow-x-auto">
                    <SegmentedControl
                        options={STATUS_OPTIONS}
                        value={task.status}
                        onChange={handleStatusChange}
                        aria-label="Task status"
                    />
                </div>
            </div>

            {/* Approval Gate */}
            {(task.gate?.workflowId || (canArchive && task.status === 'in_review')) && (
                <div className="space-y-2 pt-1">
                    {task.gate?.workflowId ? (
                        <GateBadge
                            gate={task.gate}
                            workflowTitle={linkedWorkflow?.title || 'Approval workflow'}
                            canRemove={canArchive}
                            onRemove={async () => {
                                try {
                                    await removeGate.mutateAsync(task._id);
                                    toast.success('Approval gate removed');
                                } catch (err) {
                                    toast.error(err?.response?.data?.message || 'Could not remove gate');
                                }
                            }}
                        />
                    ) : isAddingGate ? (
                        <div className="flex flex-wrap items-end gap-2 p-3 rounded-row bg-hover border border-line">
                            <div className="flex-1 min-w-[200px]">
                                <Select
                                    label="Approval workflow"
                                    value={selectedGateWorkflowId}
                                    onChange={(e) => setSelectedGateWorkflowId(e.target.value)}
                                    options={[
                                        { value: '', label: 'Select SUBMITTED approval…' },
                                        ...submittedApprovalWorkflows.map((w) => ({
                                            value: w._id,
                                            label: w.title,
                                        })),
                                    ]}
                                />
                            </div>
                            <Button
                                type="button"
                                size="sm"
                                variant="primary"
                                disabled={!selectedGateWorkflowId}
                                loading={addGate.isPending}
                                onClick={async () => {
                                    try {
                                        await addGate.mutateAsync({
                                            taskId: task._id,
                                            workflowId: selectedGateWorkflowId,
                                        });
                                        setIsAddingGate(false);
                                        setSelectedGateWorkflowId('');
                                        toast.success('Approval gate added');
                                    } catch (err) {
                                        toast.error(err?.response?.data?.message || 'Could not add gate');
                                    }
                                }}
                            >
                                Confirm
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => setIsAddingGate(false)}
                            >
                                Cancel
                            </Button>
                        </div>
                    ) : (
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            leftIcon={<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
                            onClick={() => setIsAddingGate(true)}
                        >
                            Add Gate
                        </Button>
                    )}
                </div>
            )}

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                    label="Priority"
                    value={task.priority || 'none'}
                    onChange={(e) => handlePatch({ priority: e.target.value })}
                    options={[
                        { value: 'none', label: 'None' },
                        { value: 'low', label: 'Low' },
                        { value: 'medium', label: 'Medium' },
                        { value: 'high', label: 'High' },
                        { value: 'urgent', label: 'Urgent' },
                    ]}
                />

                <Select
                    label="Assignee"
                    value={task.assigneeId || ''}
                    onChange={(e) =>
                        handlePatch({ assigneeId: e.target.value || null })
                    }
                    options={[
                        { value: '', label: 'Unassigned' },
                        ...orgUsers.map((u) => {
                            const wl = loadByUser.get(u._id);
                            const suffix = wl ? ` (${wl.loadPercent}% load)` : '';
                            return {
                                value: u._id,
                                label: `${u.name || u.email}${suffix}`,
                            };
                        }),
                    ]}
                />

                <div>
                    <label
                        htmlFor="task-due-date"
                        className="block text-[12px] font-semibold text-muted mb-1.5"
                    >
                        Due date
                    </label>
                    <input
                        id="task-due-date"
                        type="date"
                        value={
                            task.dueDate
                                ? new Date(task.dueDate).toISOString().slice(0, 10)
                                : ''
                        }
                        onChange={(e) =>
                            handlePatch({
                                dueDate: e.target.value
                                    ? new Date(e.target.value).toISOString()
                                    : null,
                            })
                        }
                        className="w-full h-[40px] px-3 rounded-control bg-card border border-line text-body text-ink focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                </div>

                <div>
                    <label
                        htmlFor="task-estimate"
                        className="block text-[12px] font-semibold text-muted mb-1.5"
                    >
                        Estimate (hours)
                    </label>
                    <input
                        id="task-estimate"
                        type="number"
                        min={0}
                        max={1000}
                        step="0.5"
                        value={estimateInput}
                        onChange={(e) => setEstimateInput(e.target.value)}
                        onBlur={() => {
                            const num = Number(estimateInput);
                            if (Number.isFinite(num) && num !== task.estimateHours) {
                                handlePatch({ estimateHours: num });
                            }
                        }}
                        className="w-full h-[40px] px-3 rounded-control bg-card border border-line text-body text-ink focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                </div>
            </div>

            {/* Labels + Decision pin */}
            <div className="space-y-3">
                <div>
                    <label
                        htmlFor="task-labels"
                        className="block text-[12px] font-semibold text-muted mb-1.5"
                    >
                        Labels (comma-separated)
                    </label>
                    <input
                        id="task-labels"
                        type="text"
                        value={labelsInput}
                        onChange={(e) => setLabelsInput(e.target.value)}
                        onBlur={() => {
                            const parsed = labelsInput
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .slice(0, 10);
                            handlePatch({ labels: parsed });
                        }}
                        placeholder="backend, security"
                        className="w-full h-[40px] px-3 rounded-control bg-card border border-line text-body text-ink focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                </div>

                <label className="inline-flex items-center gap-2 text-body text-ink cursor-pointer">
                    <input
                        type="checkbox"
                        checked={Boolean(task.isDecision)}
                        onChange={(e) =>
                            handlePatch({ isDecision: e.target.checked })
                        }
                    />
                    <CheckCircle2 className="w-4 h-4 text-brand" aria-hidden="true" />
                    <span>Pin to Decision Log</span>
                </label>
            </div>

            {/* Description */}
            <div>
                <label
                    htmlFor="task-description"
                    className="block text-[12px] font-semibold text-muted mb-1.5"
                >
                    Description
                </label>
                <textarea
                    id="task-description"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    onBlur={() => {
                        if (description !== (task.description || '')) {
                            handlePatch({ description });
                        }
                    }}
                    placeholder="Add context, acceptance criteria, or links…"
                    className="w-full p-3 rounded-control bg-card border border-line text-body text-ink focus:outline-none focus:ring-2 focus:ring-brand"
                />
            </div>

            {/* Blockers */}
            <div className="space-y-3 pt-2 border-t border-line">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                    Blocked by ({(task.blockedBy || []).length})
                </div>

                {(task.blockedBy || []).length > 0 && (
                    <div className="space-y-2">
                        {(task.blockedBy || []).map((bid) => {
                            const b = taskById.get(bid);
                            const label = b
                                ? `${projectKey}-${b.number} · ${b.title}`
                                : bid;
                            return (
                                <div
                                    key={bid}
                                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-row bg-hover border border-line"
                                >
                                    <button
                                        type="button"
                                        onClick={() => b && onSelectTask?.(b)}
                                        className="inline-flex items-center gap-2 text-left text-body font-medium text-ink hover:text-brand truncate bg-transparent border-0 p-0 cursor-pointer"
                                    >
                                        <Link2 className="w-3.5 h-3.5 shrink-0 text-muted" aria-hidden="true" />
                                        <span className="truncate">{label}</span>
                                    </button>
                                    <button
                                        type="button"
                                        aria-label={`Remove blocker ${label}`}
                                        onClick={() => handleRemoveBlocker(bid)}
                                        className="text-muted hover:text-pill-coral-text p-1 rounded-control"
                                    >
                                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}

                <div className="flex items-end gap-2">
                    <div className="flex-1">
                        <Select
                            aria-label="Add blocker task"
                            value={selectedBlockerId}
                            onChange={(e) => setSelectedBlockerId(e.target.value)}
                            options={[
                                { value: '', label: 'Select blocking task…' },
                                ...candidateBlockers.map((t) => ({
                                    value: t._id,
                                    label: `${projectKey}-${t.number} · ${t.title}`,
                                })),
                            ]}
                        />
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
                        onClick={handleAddBlocker}
                        disabled={!selectedBlockerId}
                        loading={addBlocker.isPending}
                    >
                        Add
                    </Button>
                </div>
            </div>

            {/* Comments */}
            <div className="pt-2 border-t border-line">
                <CommentsPanel taskId={task._id} />
            </div>

            {/* Activity & Archive */}
            <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3 text-meta text-muted">
                <div>
                    v{task.version} · Created{' '}
                    {task.createdAt ? format(new Date(task.createdAt), 'MMM d, yyyy') : ''}
                </div>
                {canArchive && (
                    <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        leftIcon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                        onClick={() => setIsArchiveOpen(true)}
                    >
                        Archive task
                    </Button>
                )}
            </div>

            <Modal
                isOpen={isArchiveOpen}
                onClose={() => setIsArchiveOpen(false)}
                title={`Archive ${projectKey}-${task.number}?`}
                description="This task will be removed from active boards and workload calculations."
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setIsArchiveOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            variant="danger"
                            loading={deleteTask.isPending}
                            onClick={handleArchive}
                        >
                            Archive
                        </Button>
                    </>
                }
            />
        </div>
    );
}

export function TaskDetailDrawer({
    taskId,
    projectId,
    projectKey,
    orgUsers = [],
    onClose,
    onSelectTask,
}) {
    const triggerRef = useRef(null);
    const drawerRef = useRef(null);
    const { hasRole } = useActiveOrg();
    const canArchive = hasRole('ADMIN', 'MANAGER');

    const { data: task, isLoading } = useTaskQuery(taskId);
    const { data: listData } = useTasksQuery(projectId, {});
    const { data: workloadData } = useWorkloadQuery();

    useEffect(() => {
        if (!taskId) return;
        triggerRef.current = document.activeElement;
        drawerRef.current?.focus();

        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose?.();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            if (triggerRef.current && typeof triggerRef.current.focus === 'function') {
                triggerRef.current.focus();
            }
        };
    }, [taskId, onClose]);

    if (!taskId) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose?.();
            }}
        >
            <aside
                ref={drawerRef}
                role="dialog"
                aria-modal="true"
                aria-label={task ? `${projectKey}-${task.number} details` : 'Task details'}
                tabIndex={-1}
                className="w-full max-w-[540px] h-full bg-card border-l border-line p-6 overflow-y-auto shadow-2xl focus:outline-none"
            >
                <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-line">
                    <div className="flex items-center gap-2">
                        <Pill variant="approval">
                            {task ? `${projectKey}-${task.number}` : 'Loading…'}
                        </Pill>
                    </div>
                    <button
                        type="button"
                        aria-label="Close task drawer"
                        onClick={onClose}
                        className="w-8 h-8 rounded-control grid place-items-center text-muted hover:text-ink hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>

                {isLoading || !task ? (
                    <div className="space-y-4">
                        <Skeleton className="h-8 w-3/4" />
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-32 w-full" />
                    </div>
                ) : (
                    <TaskDetailBody
                        key={`${task._id}-${task.version}`}
                        task={task}
                        projectId={projectId}
                        projectKey={projectKey}
                        orgUsers={orgUsers}
                        allProjectTasks={listData?.tasks || []}
                        workloadMembers={workloadData?.members || []}
                        canArchive={canArchive}
                        onClose={onClose}
                        onSelectTask={onSelectTask}
                    />
                )}
            </aside>
        </div>
    );
}

export default TaskDetailDrawer;
