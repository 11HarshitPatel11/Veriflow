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
