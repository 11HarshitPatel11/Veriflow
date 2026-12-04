import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    AlertOctagon,
    AlertTriangle,
    ArrowDown,
    ArrowRight,
    ArrowUp,
    Calendar,
    Flame,
    Minus,
    ShieldCheck,
} from 'lucide-react';
import { format } from 'date-fns';
import { Avatar, Pill } from '../ui';
import { isTaskOverdue } from '../../utils/taskflowHelpers';

export function PriorityIcon({ priority = 'none', className = 'w-3.5 h-3.5' }) {
    switch (priority) {
        case 'urgent':
            return (
                <Flame
                    className={`${className} text-pill-coral-text`}
                    strokeWidth={1.75}
                    aria-label="Urgent priority"
                />
            );
        case 'high':
            return (
                <ArrowUp
                    className={`${className} text-pill-coral-text`}
                    strokeWidth={1.75}
                    aria-label="High priority"
                />
            );
        case 'medium':
            return (
                <ArrowRight
                    className={`${className} text-pill-blue-text`}
                    strokeWidth={1.75}
                    aria-label="Medium priority"
                />
            );
        case 'low':
            return (
                <ArrowDown
                    className={`${className} text-muted`}
                    strokeWidth={1.75}
                    aria-label="Low priority"
                />
            );
        default:
            return (
                <Minus
                    className={`${className} text-muted`}
                    strokeWidth={1.75}
                    aria-label="No priority"
                />
            );
    }
}

export function TaskCard({ task, projectKey, assignee, onOpen, isOverlay = false }) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({
        id: task._id,
        data: { task },
        disabled: isOverlay,
    });

    const style = isOverlay
        ? undefined
        : {
              transform: CSS.Transform.toString(transform),
              transition,
              opacity: isDragging ? 0.4 : 1,
          };

    const overdue = isTaskOverdue(task);
    const issueKey = `${projectKey}-${task.number}`;

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            onOpen?.(task);
        }
        attributes?.onKeyDown?.(e);
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            role="button"
            tabIndex={0}
            aria-label={`${issueKey} ${task.title}`}
            onKeyDown={handleKeyDown}
            onClick={() => onOpen?.(task)}
            className={`
                bg-card border border-line rounded-row p-3 space-y-2.5 text-left select-none
                cursor-grab active:cursor-grabbing
                transition-colors duration-hover ease-veriflow hover:border-brand/60
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand
                ${isOverlay ? 'shadow-lg border-brand' : ''}
            `}
        >
            <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-muted">
                    <PriorityIcon priority={task.priority} />
                    <span>{issueKey}</span>
                    {task.gate?.workflowId && (
                        <ShieldCheck
                            className={`w-3.5 h-3.5 ${
                                task.gate.resolvedAt ? 'text-brand' : 'text-pill-coral-text'
                            }`}
                            strokeWidth={1.75}
                            aria-label={task.gate.resolvedAt ? 'Gate cleared' : 'Gated task'}
                        />
                    )}
                    {task.healthScore && task.healthScore.score < 70 && (
                        <AlertTriangle
                            className="w-3.5 h-3.5 text-pill-coral-text"
                            strokeWidth={1.75}
                            title={
                                task.healthScore.reasons?.length
                                    ? task.healthScore.reasons.join(' · ')
                                    : `Health score ${task.healthScore.score}`
                            }
                            aria-label={`Low health score ${task.healthScore.score}`}
                        />
                    )}
                </span>

                {task.isBlocked && (
                    <Pill
                        variant="blocked"
                        icon={<AlertOctagon className="w-3 h-3" strokeWidth={1.75} />}
                    >
                        Blocked
                    </Pill>
                )}
            </div>

            <div className="text-[14px] font-semibold text-ink leading-[1.35] line-clamp-2">
                {task.title}
            </div>

            {Array.isArray(task.labels) && task.labels.length > 0 && (
                <div className="flex flex-wrap gap-1">
                    {task.labels.slice(0, 3).map((lbl) => (
                        <span
                            key={lbl}
                            className="text-[11px] font-medium px-2 py-[1px] rounded-pill bg-hover text-muted border border-line"
                        >
                            {lbl}
                        </span>
                    ))}
                </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
                {task.dueDate ? (
                    <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                            overdue ? 'text-pill-coral-text' : 'text-muted'
                        }`}
                    >
                        <Calendar className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                        {format(new Date(task.dueDate), 'MMM d')}
                    </span>
                ) : (
                    <span />
                )}

                {assignee ? (
                    <Avatar
                        src={assignee.avatar}
                        userId={assignee._id}
                        alt={assignee.name || 'Assignee'}
                        size="xs"
                    />
                ) : null}
            </div>
        </div>
    );
}

export default TaskCard;
