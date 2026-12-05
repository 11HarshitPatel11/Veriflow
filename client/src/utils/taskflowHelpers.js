import React from 'react';
import { toast } from 'react-hot-toast';

export const BOARD_COLUMNS = [
    { id: 'backlog', label: 'Backlog' },
    { id: 'todo', label: 'Todo' },
    { id: 'in_progress', label: 'In Progress' },
    { id: 'in_review', label: 'In Review' },
    { id: 'done', label: 'Done' },
];

export const STATUS_LABELS = {
    backlog: 'Backlog',
    todo: 'Todo',
    in_progress: 'In Progress',
    in_review: 'In Review',
    done: 'Done',
    canceled: 'Canceled',
};

export function isTaskOverdue(task) {
    if (!task?.dueDate) return false;
    if (task.status === 'done' || task.status === 'canceled') return false;
    return new Date(task.dueDate).getTime() < Date.now();
}

export function parseTaskFiltersFromParams(searchParams) {
    const statusesRaw = searchParams.get('statuses') || '';
    const statuses = statusesRaw ? statusesRaw.split(',').filter(Boolean) : [];
    return {
        statuses,
        assigneeId: searchParams.get('assigneeId') || '',
        priority: searchParams.get('priority') || '',
        label: searchParams.get('label') || '',
        isBlocked: searchParams.get('isBlocked') === 'true',
        dueBefore: searchParams.get('dueBefore') || '',
        q: searchParams.get('q') || '',
        sort: searchParams.get('sort') === 'dueDate' ? 'dueDate' : 'order',
    };
}

export function writeTaskFiltersToParams(prevParams, nextFilters) {
    const next = new URLSearchParams(prevParams);
    if (nextFilters.statuses?.length) {
        next.set('statuses', nextFilters.statuses.join(','));
    } else {
        next.delete('statuses');
    }
    for (const key of ['assigneeId', 'priority', 'label', 'dueBefore', 'q']) {
        if (nextFilters[key]) next.set(key, nextFilters[key]);
        else next.delete(key);
    }
    if (nextFilters.isBlocked) next.set('isBlocked', 'true');
    else next.delete('isBlocked');
    if (nextFilters.sort && nextFilters.sort !== 'order') next.set('sort', nextFilters.sort);
    else next.delete('sort');
    return next;
}

export function checkGateDropAllowed(task, toStatus, workflowTitle = 'Approval workflow') {
    if (toStatus !== 'done') return true;
    const isUnresolvedGate = Boolean(
        task?.isGated || (task?.gate?.workflowId && !task?.gate?.resolvedAt)
    );
    if (!isUnresolvedGate) return true;

    const wfId = task?.gate?.workflowId;
    toast.error(
        React.createElement(
            'span',
            { className: 'text-sm' },
            `Gate not cleared: approve "${workflowTitle}" first `,
            wfId
                ? React.createElement(
                      'a',
                      {
                          href: `/workflows/${wfId}`,
                          className: 'underline font-bold ml-1',
                      },
                      'Open workflow'
                  )
                : null
        )
    );
    return false;
}
