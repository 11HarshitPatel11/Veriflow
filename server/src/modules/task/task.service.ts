import { Request } from 'express';
import { Task, ITask, TaskStatus } from './task.model';
import { generateKeyBetween } from './ordering';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const AppError = require('../../utils/AppError');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createAuditLog } = require('../audit/audit.service');

export const ALLOWED_TASK_TRANSITIONS: Record<TaskStatus, readonly TaskStatus[]> = {
    backlog: ['todo', 'canceled'],
    todo: ['backlog', 'in_progress', 'canceled'],
    in_progress: ['todo', 'in_review', 'canceled'],
    in_review: ['in_progress', 'done', 'canceled'],
    done: ['in_progress', 'canceled'],
    canceled: [],
};

export function isTransitionAllowed(from: TaskStatus, to: TaskStatus): boolean {
    const allowed = ALLOWED_TASK_TRANSITIONS[from];
    return Array.isArray(allowed) && allowed.includes(to);
}

export interface MoveTaskInput {
    taskId: string;
    orgId: string;
    actorId: string;
    toStatus: TaskStatus;
    beforeId?: string | null;
    afterId?: string | null;
    expectedVersion: number;
    req?: Request | null;
}

export async function moveTask(input: MoveTaskInput): Promise<ITask> {
    const {
        taskId,
        orgId,
        actorId,
        toStatus,
        beforeId = null,
        afterId = null,
        expectedVersion,
        req = null,
    } = input;

    const currentTask = await Task.findOne({ _id: taskId, orgId, archivedAt: null });
    if (!currentTask) {
        throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
    }

    if (currentTask.version !== expectedVersion) {
        throw new AppError(
            'Task was modified concurrently or version is stale',
            409,
            'VERSION_CONFLICT',
            { currentTask: currentTask.toObject() }
        );
    }

    const isSameColumnReorder = toStatus === currentTask.status && Boolean(beforeId || afterId);
    if (toStatus !== currentTask.status && !isTransitionAllowed(currentTask.status, toStatus)) {
        throw new AppError(
            `Transition from "${currentTask.status}" to "${toStatus}" is not allowed`,
            400,
            'INVALID_TRANSITION'
        );
    }
    if (toStatus === currentTask.status && !isSameColumnReorder) {
        throw new AppError(
            `Task is already in "${toStatus}" without reorder bounds`,
            400,
            'INVALID_TRANSITION'
        );
    }

    let nextOrder = currentTask.order;
    if (beforeId || afterId) {
        const [beforeTask, afterTask] = await Promise.all([
            beforeId
                ? Task.findOne({ _id: beforeId, orgId, projectId: currentTask.projectId, archivedAt: null }).select('order')
                : null,
            afterId
                ? Task.findOne({ _id: afterId, orgId, projectId: currentTask.projectId, archivedAt: null }).select('order')
                : null,
        ]);
        if (beforeId && !beforeTask) {
            throw new AppError('beforeId task not found in project', 404, 'TASK_NOT_FOUND');
        }
        if (afterId && !afterTask) {
            throw new AppError('afterId task not found in project', 404, 'TASK_NOT_FOUND');
        }
        nextOrder = generateKeyBetween(beforeTask?.order ?? null, afterTask?.order ?? null);
    } else if (toStatus !== currentTask.status) {
        const lastInTarget = await Task.findOne({
            orgId,
            projectId: currentTask.projectId,
            status: toStatus,
            archivedAt: null,
        })
            .sort({ order: -1 })
            .select('order');
        nextOrder = generateKeyBetween(lastInTarget?.order ?? null, null);
    }

    const updateSet: Record<string, unknown> = {
        status: toStatus,
        order: nextOrder,
    };

    if (toStatus === 'in_progress' && !currentTask.startedAt) {
        updateSet.startedAt = new Date();
    }
    if (toStatus === 'done') {
        updateSet.completedAt = new Date();
    } else if (currentTask.status === 'done' && toStatus === 'in_progress') {
        updateSet.completedAt = null;
    }

    const updated = await Task.findOneAndUpdate(
        {
            _id: taskId,
            orgId,
            status: currentTask.status,
            version: expectedVersion,
            archivedAt: null,
        },
        {
            $set: updateSet,
            $inc: { version: 1 },
        },
        { new: true }
    );

    if (!updated) {
        const latest = await Task.findOne({ _id: taskId, orgId }).lean();
        throw new AppError(
            'Task was modified concurrently or version is stale',
            409,
            'VERSION_CONFLICT',
            { currentTask: latest }
        );
    }

    await createAuditLog({
        orgId,
        actorId,
        action: 'TASK_MOVED',
        entityType: 'TASK',
        entityId: updated._id,
        details: {
            oldStatus: currentTask.status,
            newStatus: updated.status,
            version: updated.version,
        },
        req,
    });

    return updated;
}
