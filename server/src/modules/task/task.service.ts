import { Request } from 'express';
import { Types } from 'mongoose';
import { Task, ITask, TaskStatus } from './task.model';
import { Project } from '../project/project.model';
import { generateKeyBetween } from './ordering';
import {
    isTaskClosed,
    computeBlockMetrics,
    wouldCreateCycle,
    analyzeBlockerGraph,
    BlockerGraphResult,
} from './graph';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const AppError = require('../../utils/AppError');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createAuditLog } = require('../audit/audit.service');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { notifyUser } = require('../notification/notification.service');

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

    if (isTaskClosed(updated.status) && !isTaskClosed(currentTask.status)) {
        await notifyUnblockedDownstreamTasks(
            updated._id.toString(),
            updated.projectId.toString(),
            orgId
        );
    }

    return updated;
}

async function notifyUnblockedDownstreamTasks(
    closedTaskId: string,
    projectId: string,
    orgId: string
): Promise<void> {
    const downstream = await Task.find({
        orgId,
        projectId,
        blockedBy: closedTaskId,
        archivedAt: null,
        status: { $nin: ['done', 'canceled'] },
    }).lean();

    if (downstream.length === 0) return;

    const allBlockerIds = Array.from(
        new Set(
            downstream.flatMap((t) => (t.blockedBy || []).map((id) => id.toString()))
        )
    );

    const blockerDocs = await Task.find({
        _id: { $in: allBlockerIds },
        orgId,
        archivedAt: null,
    })
        .select('_id status')
        .lean();

    const statusById = new Map<string, TaskStatus>();
    for (const b of blockerDocs) {
        statusById.set(b._id.toString(), b.status);
    }

    const unblockedTasks = downstream.filter((t) => {
        if (!t.assigneeId) return false;
        const deps = (t.blockedBy || []).map((id) => id.toString());
        return deps.every((depId) => {
            const st = statusById.get(depId);
            return !st || isTaskClosed(st);
        });
    });

    if (unblockedTasks.length === 0) return;

    const project = await Project.findOne({ _id: projectId, orgId }).select('key').lean();
    if (!project) return;

    await Promise.all(
        unblockedTasks.map((t) =>
            notifyUser(
                t.assigneeId!.toString(),
                orgId,
                `${project.key}-${t.number} is unblocked`,
                `/projects/${projectId}/tasks/${t._id.toString()}`,
                'INFO'
            )
        )
    );
}

export async function enrichTasksWithBlockState<
    T extends { blockedBy?: unknown[]; [key: string]: unknown }
>(
    tasks: T[],
    orgId: string
): Promise<Array<T & { isBlocked: boolean; blockedForHours: number }>> {
    const allBlockerIds = Array.from(
        new Set(
            tasks.flatMap((t) =>
                Array.isArray(t.blockedBy) ? t.blockedBy.map((id) => String(id)) : []
            )
        )
    );

    const blockerDocs =
        allBlockerIds.length > 0
            ? await Task.find({
                  _id: { $in: allBlockerIds },
                  orgId,
                  archivedAt: null,
              })
                  .select('_id status createdAt')
                  .lean()
            : [];

    const blockerById = new Map<string, { status: TaskStatus; createdAt?: Date }>();
    for (const b of blockerDocs) {
        blockerById.set(b._id.toString(), { status: b.status, createdAt: b.createdAt });
    }

    return tasks.map((t) => {
        const plain =
            typeof (t as { toObject?: () => T }).toObject === 'function'
                ? (t as unknown as { toObject: () => T }).toObject()
                : t;
        const deps = Array.isArray(plain.blockedBy)
            ? plain.blockedBy
                  .map((id) => blockerById.get(String(id)))
                  .filter((b): b is { status: TaskStatus; createdAt?: Date } => Boolean(b))
            : [];
        const metrics = computeBlockMetrics(deps);
        return {
            ...plain,
            isBlocked: metrics.isBlocked,
            blockedForHours: metrics.blockedForHours,
        };
    });
}

export interface BlockerInput {
    taskId: string;
    blockerId: string;
    orgId: string;
    actorId: string;
    req?: Request | null;
}

export async function addBlocker(input: BlockerInput): Promise<ITask> {
    const { taskId, blockerId, orgId, actorId, req = null } = input;

    if (taskId === blockerId) {
        throw new AppError('A task cannot block itself', 409, 'BLOCKER_CYCLE');
    }

    const [task, blocker] = await Promise.all([
        Task.findOne({ _id: taskId, orgId, archivedAt: null }),
        Task.findOne({ _id: blockerId, orgId, archivedAt: null }),
    ]);

    if (!task) {
        throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
    }
    if (!blocker) {
        throw new AppError('Blocker task not found', 404, 'TASK_NOT_FOUND');
    }

    const alreadyLinked = (task.blockedBy || []).some((id) => id.toString() === blockerId);
    if (!alreadyLinked && (task.blockedBy || []).length >= 20) {
        throw new AppError('A task cannot have more than 20 blockers', 400, 'MAX_BLOCKERS_EXCEEDED');
    }

    const orgTasks = await Task.find({
        orgId,
        archivedAt: null,
    })
        .select('_id blockedBy')
        .lean();

    const graphInputs = orgTasks.map((t) => ({
        id: t._id.toString(),
        blockedBy: (t.blockedBy || []).map((id) => id.toString()),
    }));

    if (wouldCreateCycle(graphInputs, taskId, blockerId)) {
        throw new AppError('Adding this blocker would create a dependency cycle', 409, 'BLOCKER_CYCLE');
    }

    const updated = await Task.findOneAndUpdate(
        { _id: taskId, orgId, archivedAt: null },
        {
            $addToSet: { blockedBy: blocker._id },
            $inc: { version: 1 },
        },
        { new: true }
    );

    if (!updated) {
        throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
    }

    await createAuditLog({
        orgId,
        actorId,
        action: 'TASK_BLOCKER_ADDED',
        entityType: 'TASK',
        entityId: updated._id,
        details: {
            blockerId,
            version: updated.version,
        },
        req,
    });

    return updated;
}

export async function removeBlocker(input: BlockerInput): Promise<ITask> {
    const { taskId, blockerId, orgId, actorId, req = null } = input;

    const updated = await Task.findOneAndUpdate(
        { _id: taskId, orgId, archivedAt: null },
        {
            $pull: { blockedBy: new Types.ObjectId(blockerId) },
            $inc: { version: 1 },
        },
        { new: true }
    );

    if (!updated) {
        throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
    }

    await createAuditLog({
        orgId,
        actorId,
        action: 'TASK_BLOCKER_REMOVED',
        entityType: 'TASK',
        entityId: updated._id,
        details: {
            blockerId,
            version: updated.version,
        },
        req,
    });

    return updated;
}

export async function getProjectBlockerGraph(
    projectId: string,
    orgId: string
): Promise<BlockerGraphResult> {
    const project = await Project.findOne({ _id: projectId, orgId }).select('_id').lean();
    if (!project) {
        throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }

    const tasks = await Task.find({ orgId, projectId, archivedAt: null })
        .select('_id number title status priority estimateHours blockedBy createdAt')
        .lean();

    return analyzeBlockerGraph(
        tasks.map((t) => ({
            id: t._id.toString(),
            number: t.number,
            title: t.title,
            status: t.status,
            priority: t.priority,
            estimateHours: t.estimateHours || 0,
            blockedBy: (t.blockedBy || []).map((id) => id.toString()),
            createdAt: t.createdAt,
        }))
    );
}
