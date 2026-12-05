import React, { useMemo, useState } from 'react';
import {
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    closestCorners,
    useDroppable,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { toast } from 'react-hot-toast';
import {
    useCreateTaskMutation,
    useMoveTaskMutation,
    useTasksQuery,
} from '../../services/tasks.api';
import { Button, Input, Modal, Select, Skeleton } from '../ui';
import { TaskCard } from './TaskCard';
import { BOARD_COLUMNS, checkGateDropAllowed } from '../../utils/taskflowHelpers';

const VIRTUAL_THRESHOLD = 50;
const VIRTUAL_WINDOW_SIZE = 40;

function KanbanColumn({
    column,
    tasks,
    projectKey,
    userMap,
    onOpenTask,
    onQuickAdd,
}) {
    const { setNodeRef, isOver } = useDroppable({
        id: `col-${column.id}`,
        data: { columnId: column.id },
    });

    const [scrollIndex, setScrollIndex] = useState(0);
    const shouldVirtualize = tasks.length > VIRTUAL_THRESHOLD;
    const visibleTasks = shouldVirtualize
        ? tasks.slice(scrollIndex, scrollIndex + VIRTUAL_WINDOW_SIZE)
        : tasks;

    const handleScroll = (e) => {
        if (!shouldVirtualize) return;
        const el = e.currentTarget;
        const ratio =
            el.scrollHeight > el.clientHeight
                ? el.scrollTop / (el.scrollHeight - el.clientHeight)
                : 0;
        const maxStart = Math.max(0, tasks.length - VIRTUAL_WINDOW_SIZE);
        setScrollIndex(Math.min(maxStart, Math.floor(ratio * maxStart)));
    };

    return (
        <section
            aria-label={`${column.label} column`}
            className={`
                flex flex-col rounded-card border bg-sheet/60 min-w-[260px] flex-1 max-h-[72vh]
                transition-colors duration-hover
                ${isOver ? 'border-brand bg-hover/40' : 'border-line'}
            `}
        >
            <div className="flex items-center justify-between px-3.5 py-3 border-b border-line shrink-0">
                <div className="flex items-center gap-2">
                    <h2 className="text-[13px] font-bold text-ink m-0">{column.label}</h2>
                    <span className="text-[11px] font-bold px-2 py-[1px] rounded-pill bg-hover text-muted">
                        {tasks.length}
                    </span>
                </div>
                <button
                    type="button"
                    aria-label={`Add task to ${column.label}`}
                    onClick={() => onQuickAdd(column.id)}
                    className="w-7 h-7 rounded-control grid place-items-center text-muted hover:text-ink hover:bg-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                    <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
            </div>

            <div
                ref={setNodeRef}
                onScroll={handleScroll}
                className="p-2.5 space-y-2.5 overflow-y-auto flex-1 min-h-[140px]"
            >
                <SortableContext
                    items={visibleTasks.map((t) => t._id)}
                    strategy={verticalListSortingStrategy}
                >
                    {visibleTasks.map((task) => (
                        <TaskCard
                            key={task._id}
                            task={task}
                            projectKey={projectKey}
                            assignee={task.assigneeId ? userMap.get(task.assigneeId) : null}
                            onOpen={onOpenTask}
                        />
                    ))}
                </SortableContext>

                {tasks.length === 0 && (
                    <div className="h-24 rounded-row border border-dashed border-line grid place-items-center text-meta text-muted">
                        Drop tasks here
                    </div>
                )}

                {shouldVirtualize && (
                    <div className="text-center text-[11px] text-muted py-1">
                        Showing {scrollIndex + 1}–
                        {Math.min(tasks.length, scrollIndex + VIRTUAL_WINDOW_SIZE)} of{' '}
                        {tasks.length}
                    </div>
                )}
            </div>
        </section>
    );
}

export function KanbanBoard({ projectId, projectKey, orgUsers = [], onOpenTask }) {
    const { data, isLoading } = useTasksQuery(projectId, {});
    const moveTaskMutation = useMoveTaskMutation(projectId);
    const createTaskMutation = useCreateTaskMutation(projectId);

    const [activeTask, setActiveTask] = useState(null);
    const [quickAddStatus, setQuickAddStatus] = useState(null);
    const [quickTitle, setQuickTitle] = useState('');
    const [quickPriority, setQuickPriority] = useState('none');

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const userMap = useMemo(
        () => new Map(orgUsers.map((u) => [u._id, u])),
        [orgUsers]
    );

    const tasks = useMemo(() => data?.tasks || [], [data]);

    const columnsByStatus = useMemo(() => {
        const grouped = {
            backlog: [],
            todo: [],
            in_progress: [],
            in_review: [],
            done: [],
        };
        for (const t of tasks) {
            if (grouped[t.status]) {
                grouped[t.status].push(t);
            }
        }
        for (const col of Object.keys(grouped)) {
            grouped[col].sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0));
        }
        return grouped;
    }, [tasks]);

    const handleDragStart = (event) => {
        const dragged = tasks.find((t) => t._id === event.active.id);
        setActiveTask(dragged || null);
    };

    const handleDragEnd = (event) => {
        setActiveTask(null);
        const { active, over } = event;
        if (!over) return;

        const draggedTask = tasks.find((t) => t._id === active.id);
        if (!draggedTask) return;

        const overId = String(over.id);
        let toStatus = draggedTask.status;
        let beforeId = null;
        let afterId = null;

        if (overId.startsWith('col-')) {
            toStatus = overId.replace('col-', '');
            const destList = columnsByStatus[toStatus] || [];
            const last = destList[destList.length - 1];
            if (last && last._id !== draggedTask._id) {
                beforeId = last._id;
            }
        } else {
            const overTask = tasks.find((t) => t._id === overId);
            if (!overTask) return;
            toStatus = overTask.status;
            if (overTask._id === draggedTask._id) return;

            const destList = (columnsByStatus[toStatus] || []).filter(
                (t) => t._id !== draggedTask._id
            );
            const overIdx = destList.findIndex((t) => t._id === overTask._id);
            if (overIdx >= 0) {
                afterId = destList[overIdx]._id;
                beforeId = overIdx > 0 ? destList[overIdx - 1]._id : null;
            }
        }

        if (toStatus === draggedTask.status && !beforeId && !afterId) {
            return;
        }

        if (!checkGateDropAllowed(draggedTask, toStatus)) {
            return;
        }

        moveTaskMutation.mutate({
            taskId: draggedTask._id,
            toStatus,
            beforeId,
            afterId,
            expectedVersion: draggedTask.version || 1,
        });
    };

    const handleCreateTask = async (e) => {
        e.preventDefault();
        if (!quickTitle.trim()) return;
        try {
            await createTaskMutation.mutateAsync({
                title: quickTitle.trim(),
                status: quickAddStatus || 'todo',
                priority: quickPriority,
            });
            toast.success('Task created');
            setQuickTitle('');
            setQuickPriority('none');
            setQuickAddStatus(null);
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to create task');
        }
    };

    if (isLoading) {
        return (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                {BOARD_COLUMNS.map((c) => (
                    <div key={c.id} className="space-y-3">
                        <Skeleton className="h-9 w-full" />
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-24 w-full" />
                    </div>
                ))}
            </div>
        );
    }

    return (
        <>
            <DndContext
                sensors={sensors}
                collisionDetection={closestCorners}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
            >
                <div className="flex gap-4 overflow-x-auto pb-2">
                    {BOARD_COLUMNS.map((col) => (
                        <KanbanColumn
                            key={col.id}
                            column={col}
                            tasks={columnsByStatus[col.id] || []}
                            projectKey={projectKey}
                            userMap={userMap}
                            onOpenTask={onOpenTask}
                            onQuickAdd={(statusId) => setQuickAddStatus(statusId)}
                        />
                    ))}
                </div>

                <DragOverlay>
                    {activeTask ? (
                        <TaskCard
                            task={activeTask}
                            projectKey={projectKey}
                            assignee={
                                activeTask.assigneeId ? userMap.get(activeTask.assigneeId) : null
                            }
                            isOverlay
                        />
                    ) : null}
                </DragOverlay>
            </DndContext>

            <Modal
                isOpen={Boolean(quickAddStatus)}
                onClose={() => setQuickAddStatus(null)}
                title="New task"
                description={`Add a task to ${quickAddStatus || 'board'}.`}
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setQuickAddStatus(null)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="quick-task-form"
                            variant="primary"
                            loading={createTaskMutation.isPending}
                        >
                            Create task
                        </Button>
                    </>
                }
            >
                <form id="quick-task-form" onSubmit={handleCreateTask} className="space-y-4">
                    <Input
                        label="Task title"
                        value={quickTitle}
                        onChange={(e) => setQuickTitle(e.target.value)}
                        placeholder="e.g. Implement OAuth callback"
                        required
                    />
                    <Select
                        label="Priority"
                        value={quickPriority}
                        onChange={(e) => setQuickPriority(e.target.value)}
                        options={[
                            { value: 'none', label: 'None' },
                            { value: 'low', label: 'Low' },
                            { value: 'medium', label: 'Medium' },
                            { value: 'high', label: 'High' },
                            { value: 'urgent', label: 'Urgent' },
                        ]}
                    />
                </form>
            </Modal>
        </>
    );
}

export default KanbanBoard;
