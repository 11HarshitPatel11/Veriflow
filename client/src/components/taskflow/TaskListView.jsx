import React, { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { toast } from 'react-hot-toast';
import {
    AlertOctagon,
    Archive,
    ArrowUpDown,
    Search,
} from 'lucide-react';
import {
    listTasks,
    useDeleteTaskMutation,
    useTasksQuery,
} from '../../services/tasks.api';
import useActiveOrg from '../../hooks/useActiveOrg';
import {
    STATUS_LABELS,
    isTaskOverdue,
    parseTaskFiltersFromParams,
    writeTaskFiltersToParams,
} from '../../utils/taskflowHelpers';
import {
    Avatar,
    Button,
    Card,
    EmptyState,
    Modal,
    Pill,
    Select,
    Skeleton,
} from '../ui';
import { PriorityIcon } from './TaskCard';

const STATUS_KEYS = ['backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled'];

export function TaskListView({ projectId, projectKey, orgUsers = [], onOpenTask }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const { hasRole } = useActiveOrg();
    const canArchive = hasRole('ADMIN', 'MANAGER');
    const deleteTaskMutation = useDeleteTaskMutation(projectId);

    const filters = useMemo(
        () => parseTaskFiltersFromParams(searchParams),
        [searchParams]
    );

    const [searchInput, setSearchInput] = useState(filters.q);
    const debounceRef = useRef(null);
    const [extraPages, setExtraPages] = useState({ cursorKey: '', tasks: [], nextCursor: null });
    const [loadingMore, setLoadingMore] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);
    const [isBulkArchiveOpen, setIsBulkArchiveOpen] = useState(false);
    const rowRefs = useRef([]);

    const apiFilters = useMemo(() => {
        const f = { sort: filters.sort, limit: 50 };
        if (filters.statuses.length === 1) f.status = filters.statuses[0];
        if (filters.assigneeId) f.assigneeId = filters.assigneeId;
        if (filters.priority) f.priority = filters.priority;
        if (filters.label) f.label = filters.label;
        if (filters.isBlocked) f.isBlocked = 'true';
        if (filters.dueBefore) f.dueBefore = new Date(filters.dueBefore).toISOString();
        if (filters.q) f.q = filters.q;
        return f;
    }, [filters]);

    const filterSignature = JSON.stringify(apiFilters);
    const { data, isLoading } = useTasksQuery(projectId, apiFilters);

    const userMap = useMemo(
        () => new Map(orgUsers.map((u) => [u._id, u])),
        [orgUsers]
    );

    const rawTasks = useMemo(() => {
        const base = data?.tasks || [];
        if (extraPages.cursorKey === filterSignature && extraPages.tasks.length > 0) {
            const seen = new Set(base.map((t) => t._id));
            return [...base, ...extraPages.tasks.filter((t) => !seen.has(t._id))];
        }
        return base;
    }, [data, extraPages, filterSignature]);

    const visibleTasks = useMemo(() => {
        if (filters.statuses.length <= 1) return rawTasks;
        return rawTasks.filter((t) => filters.statuses.includes(t.status));
    }, [rawTasks, filters.statuses]);

    const nextCursor =
        extraPages.cursorKey === filterSignature
            ? extraPages.nextCursor
            : data?.nextCursor || null;

    const updateFilters = (patch) => {
        const merged = { ...filters, ...patch };
        setSearchParams(writeTaskFiltersToParams(searchParams, merged));
    };

    const handleSearchChange = (e) => {
        const val = e.target.value;
        setSearchInput(val);
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            updateFilters({ q: val.trim() });
        }, 300);
    };

    const toggleStatusChip = (st) => {
        const exists = filters.statuses.includes(st);
        const nextStatuses = exists
            ? filters.statuses.filter((s) => s !== st)
            : [...filters.statuses, st];
        updateFilters({ statuses: nextStatuses });
    };

    const handleLoadMore = async () => {
        if (!nextCursor || loadingMore) return;
        setLoadingMore(true);
        try {
            const res = await listTasks(projectId, { ...apiFilters, cursor: nextCursor });
            setExtraPages((prev) => ({
                cursorKey: filterSignature,
                tasks:
                    prev.cursorKey === filterSignature
                        ? [...prev.tasks, ...(res.tasks || [])]
                        : res.tasks || [],
                nextCursor: res.nextCursor || null,
            }));
        } catch {
            toast.error('Failed to load more tasks');
        } finally {
            setLoadingMore(false);
        }
    };

    const toggleSelectAll = () => {
        if (selectedIds.length === visibleTasks.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(visibleTasks.map((t) => t._id));
        }
    };

    const toggleSelectRow = (id) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
    };

    const handleBulkArchive = async () => {
        try {
            await Promise.all(selectedIds.map((id) => deleteTaskMutation.mutateAsync(id)));
            toast.success(`Archived ${selectedIds.length} task(s)`);
            setSelectedIds([]);
            setIsBulkArchiveOpen(false);
        } catch {
            toast.error('Failed to archive selected tasks');
        }
    };

    const handleRowKeyDown = (e, idx, task) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            onOpenTask?.(task);
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            rowRefs.current[idx + 1]?.focus();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            rowRefs.current[idx - 1]?.focus();
        }
    };

    return (
        <div className="space-y-4">
            {/* Filter Toolbar */}
            <Card className="p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search
                            className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                        />
                        <input
                            type="search"
                            value={searchInput}
                            onChange={handleSearchChange}
                            placeholder="Search tasks…"
                            aria-label="Search tasks"
                            className="w-full h-[38px] pl-9 pr-3 rounded-control bg-card border border-line text-body text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand"
                        />
                    </div>

                    <div className="w-44">
                        <Select
                            aria-label="Filter by assignee"
                            value={filters.assigneeId}
                            onChange={(e) => updateFilters({ assigneeId: e.target.value })}
                            options={[
                                { value: '', label: 'All assignees' },
                                ...orgUsers.map((u) => ({
                                    value: u._id,
                                    label: u.name || u.email,
                                })),
                            ]}
                        />
                    </div>

                    <div className="w-36">
                        <Select
                            aria-label="Filter by priority"
                            value={filters.priority}
                            onChange={(e) => updateFilters({ priority: e.target.value })}
                            options={[
                                { value: '', label: 'All priorities' },
                                { value: 'urgent', label: 'Urgent' },
                                { value: 'high', label: 'High' },
                                { value: 'medium', label: 'Medium' },
                                { value: 'low', label: 'Low' },
                                { value: 'none', label: 'None' },
                            ]}
                        />
                    </div>

                    <input
                        type="text"
                        value={filters.label}
                        onChange={(e) => updateFilters({ label: e.target.value })}
                        placeholder="Label…"
                        aria-label="Filter by label"
                        className="w-32 h-[38px] px-3 rounded-control bg-card border border-line text-body text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand"
                    />

                    <input
                        type="date"
                        value={filters.dueBefore}
                        onChange={(e) => updateFilters({ dueBefore: e.target.value })}
                        aria-label="Due before"
                        className="h-[38px] px-3 rounded-control bg-card border border-line text-body text-ink focus:outline-none focus:ring-2 focus:ring-brand"
                    />

                    <Button
                        type="button"
                        size="sm"
                        variant={filters.isBlocked ? 'danger' : 'secondary'}
                        onClick={() => updateFilters({ isBlocked: !filters.isBlocked })}
                    >
                        Blocked only
                    </Button>

                    <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        leftIcon={<ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />}
                        onClick={() =>
                            updateFilters({
                                sort: filters.sort === 'order' ? 'dueDate' : 'order',
                            })
                        }
                    >
                        Sort: {filters.sort === 'dueDate' ? 'Due date' : 'Order'}
                    </Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Status filters">
                        {STATUS_KEYS.map((st) => {
                            const active = filters.statuses.includes(st);
                            return (
                                <button
                                    key={st}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => toggleStatusChip(st)}
                                    className={`px-2.5 py-1 rounded-pill text-[11px] font-bold border transition-colors ${
                                        active
                                            ? 'bg-brand text-white border-brand'
                                            : 'bg-card text-muted border-line hover:text-ink'
                                    }`}
                                >
                                    {STATUS_LABELS[st]}
                                </button>
                            );
                        })}
                    </div>

                    {canArchive && selectedIds.length > 0 && (
                        <Button
                            size="sm"
                            variant="danger"
                            leftIcon={<Archive className="w-3.5 h-3.5" aria-hidden="true" />}
                            onClick={() => setIsBulkArchiveOpen(true)}
                        >
                            Archive selected ({selectedIds.length})
                        </Button>
                    )}
                </div>
            </Card>

            {isLoading ? (
                <Skeleton className="h-64 w-full" />
            ) : visibleTasks.length === 0 ? (
                <EmptyState
                    variant="results"
                    title="No matching tasks"
                    description="Try clearing a filter or create a new task on the board."
                />
            ) : (
                <Card className="p-0 overflow-hidden">
                    <div className="max-h-[65vh] overflow-auto">
                        <table className="w-full text-left border-collapse text-body">
                            <thead className="sticky top-0 bg-card z-10 border-b border-line text-[11px] uppercase tracking-[0.08em] text-muted">
                                <tr>
                                    <th className="py-3 px-3 w-10">
                                        <input
                                            type="checkbox"
                                            aria-label="Select all tasks"
                                            checked={
                                                visibleTasks.length > 0 &&
                                                selectedIds.length === visibleTasks.length
                                            }
                                            onChange={toggleSelectAll}
                                        />
                                    </th>
                                    <th className="py-3 px-2">Key</th>
                                    <th className="py-3 px-2">Title</th>
                                    <th className="py-3 px-2">Assignee</th>
                                    <th className="py-3 px-2">Status</th>
                                    <th className="py-3 px-2">Priority</th>
                                    <th className="py-3 px-2">Labels</th>
                                    <th className="py-3 px-2">Due</th>
                                    <th className="py-3 px-2">Health</th>
                                    <th className="py-3 px-3 text-right">Blockers</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                                {visibleTasks.map((task, idx) => {
                                    const assignee = task.assigneeId
                                        ? userMap.get(task.assigneeId)
                                        : null;
                                    const overdue = isTaskOverdue(task);
                                    const blockerCount = Array.isArray(task.blockedBy)
                                        ? task.blockedBy.length
                                        : 0;
                                    return (
                                        <tr
                                            key={task._id}
                                            ref={(el) => {
                                                rowRefs.current[idx] = el;
                                            }}
                                            tabIndex={0}
                                            onKeyDown={(e) => handleRowKeyDown(e, idx, task)}
                                            onClick={() => onOpenTask?.(task)}
                                            className="hover:bg-hover/60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                                        >
                                            <td
                                                className="py-2.5 px-3"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <input
                                                    type="checkbox"
                                                    aria-label={`Select ${projectKey}-${task.number}`}
                                                    checked={selectedIds.includes(task._id)}
                                                    onChange={() => toggleSelectRow(task._id)}
                                                />
                                            </td>
                                            <td className="py-2.5 px-2 font-mono text-[12px] font-bold text-muted whitespace-nowrap">
                                                {projectKey}-{task.number}
                                            </td>
                                            <td className="py-2.5 px-2 font-semibold text-ink max-w-[280px] truncate">
                                                {task.title}
                                            </td>
                                            <td className="py-2.5 px-2 whitespace-nowrap">
                                                {assignee ? (
                                                    <span className="inline-flex items-center gap-2">
                                                        <Avatar
                                                            src={assignee.avatar}
                                                            userId={assignee._id}
                                                            alt={assignee.name}
                                                            size="xs"
                                                        />
                                                        <span className="text-[13px] text-ink">
                                                            {assignee.name}
                                                        </span>
                                                    </span>
                                                ) : (
                                                    <span className="text-muted text-[12px]">
                                                        Unassigned
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2.5 px-2 whitespace-nowrap">
                                                <Pill
                                                    variant={
                                                        task.status === 'done'
                                                            ? 'approval'
                                                            : task.status === 'canceled'
                                                            ? 'blocked'
                                                            : 'neutral'
                                                    }
                                                >
                                                    {STATUS_LABELS[task.status] || task.status}
                                                </Pill>
                                            </td>
                                            <td className="py-2.5 px-2">
                                                <PriorityIcon priority={task.priority} />
                                            </td>
                                            <td className="py-2.5 px-2">
                                                <div className="flex flex-wrap gap-1">
                                                    {(task.labels || []).slice(0, 2).map((l) => (
                                                        <span
                                                            key={l}
                                                            className="text-[11px] px-1.5 py-[1px] rounded-pill bg-hover border border-line text-muted"
                                                        >
                                                            {l}
                                                        </span>
                                                    ))}
                                                </div>
                                            </td>
                                            <td
                                                className={`py-2.5 px-2 text-[12px] whitespace-nowrap ${
                                                    overdue
                                                        ? 'text-pill-coral-text font-semibold'
                                                        : 'text-muted'
                                                }`}
                                            >
                                                {task.dueDate
                                                    ? format(new Date(task.dueDate), 'MMM d')
                                                    : '—'}
                                            </td>
                                            <td className="py-2.5 px-2 whitespace-nowrap">
                                                {(() => {
                                                    const score = task.healthScore?.score ?? 100;
                                                    const reasons = task.healthScore?.reasons || [];
                                                    const dotClass =
                                                        score >= 85
                                                            ? 'bg-health-good'
                                                            : score >= 70
                                                            ? 'bg-health-warn'
                                                            : 'bg-coral';
                                                    return (
                                                        <span
                                                            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted tabular-nums"
                                                            title={
                                                                reasons.length > 0
                                                                    ? `${score}/100: ${reasons.join(' · ')}`
                                                                    : `Health ${score}/100`
                                                            }
                                                        >
                                                            <span
                                                                className={`w-2 h-2 rounded-full ${dotClass}`}
                                                                aria-label={`Health ${score}`}
                                                            />
                                                            <span>{score}</span>
                                                        </span>
                                                    );
                                                })()}
                                            </td>
                                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                                {blockerCount > 0 ? (
                                                    <span
                                                        className={`inline-flex items-center gap-1 text-[12px] font-bold ${
                                                            task.isBlocked
                                                                ? 'text-pill-coral-text'
                                                                : 'text-muted'
                                                        }`}
                                                    >
                                                        {task.isBlocked && (
                                                            <AlertOctagon className="w-3.5 h-3.5" aria-hidden="true" />
                                                        )}
                                                        {blockerCount}
                                                    </span>
                                                ) : (
                                                    <span className="text-muted text-[12px]">0</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {nextCursor && (
                        <div className="p-3 border-t border-line flex justify-center">
                            <Button
                                variant="secondary"
                                size="sm"
                                loading={loadingMore}
                                onClick={handleLoadMore}
                            >
                                Load 50 more
                            </Button>
                        </div>
                    )}
                </Card>
            )}

            <Modal
                isOpen={isBulkArchiveOpen}
                onClose={() => setIsBulkArchiveOpen(false)}
                title={`Archive ${selectedIds.length} task(s)?`}
                description="Archived tasks are hidden from active boards, lists, and workload."
                footer={
                    <>
                        <Button
                            variant="secondary"
                            onClick={() => setIsBulkArchiveOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="danger"
                            loading={deleteTaskMutation.isPending}
                            onClick={handleBulkArchive}
                        >
                            Archive selected
                        </Button>
                    </>
                }
            />
        </div>
    );
}

export default TaskListView;
