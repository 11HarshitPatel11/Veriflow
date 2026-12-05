import path from 'path';
import { Request } from 'express';
import { Types } from 'mongoose';
import { Task, ITask, TaskStatus, TaskPriority } from './task.model';
import { Project, allocateNextTaskNumber } from '../project/project.model';
import { UserRole } from '../../types/tenantRequest';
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
const User = require('../auth/user.model');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Workflow = require('../workflow/workflow.model');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createAuditLog } = require('../audit/audit.service');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { notifyUser } = require('../notification/notification.service');

function emitProjectEventSafe(
    projectId: string,
    event: 'task_created' | 'task_updated' | 'task_moved' | 'task_deleted',
    payload: Record<string, unknown>
): void {
    try {
        // Resolve src/socket.js directly so compiled dist/ shares the same io singleton
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { emitProjectEvent } = require(path.resolve(__dirname, '../../../src/socket'));
        if (typeof emitProjectEvent === 'function') {
            emitProjectEvent(projectId, event, payload);
        }
    } catch {
        // Socket.io may not be initialized in unit tests
    }
}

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

    if (toStatus === 'done' && currentTask.gate?.workflowId && !currentTask.gate?.resolvedAt) {
        const wf = await Workflow.findOne({
            _id: currentTask.gate.workflowId,
            orgId,
        })
            .select('title status')
            .lean();

        if (!wf || wf.status !== 'REJECTED') {
            const workflowIdStr = currentTask.gate.workflowId.toString();
            const workflowTitle = wf?.title || 'Approval workflow';
            throw new AppError(
                `Gate not cleared: approve "${workflowTitle}" first`,
                409,
                'GATE_BLOCKED',
                {
                    gateId: workflowIdStr,
                    workflowId: workflowIdStr,
                    workflowTitle,
                    currentWorkflowStatus: wf?.status || 'SUBMITTED',
                }
            );
        }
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

    emitProjectEventSafe(updated.projectId.toString(), 'task_moved', {
        taskId: updated._id.toString(),
        projectId: updated.projectId.toString(),
        version: updated.version,
        status: updated.status,
        order: updated.order,
    });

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
                'INFO',
                null,
                null,
                'urgent',
                null
            )
        )
    );
}

export async function enrichTasksWithBlockState<
    T extends { blockedBy?: unknown[]; gate?: { workflowId?: unknown; resolvedAt?: unknown } }
>(
    tasks: T[],
    orgId: string
): Promise<Array<T & { isBlocked: boolean; blockedForHours: number; isGated: boolean }>> {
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
        const isGated = Boolean(plain.gate?.workflowId && !plain.gate?.resolvedAt);
        return {
            ...plain,
            isBlocked: metrics.isBlocked,
            blockedForHours: metrics.blockedForHours,
            isGated,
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

const orgBlockerLocks = new Map<string, Promise<unknown>>();

function withOrgBlockerLock<T>(orgId: string, fn: () => Promise<T>): Promise<T> {
    const prev = orgBlockerLocks.get(orgId) || Promise.resolve();
    const next = prev.then(fn, fn);
    const cleanup = next.then(
        () => {
            if (orgBlockerLocks.get(orgId) === cleanup) {
                orgBlockerLocks.delete(orgId);
            }
        },
        () => {
            if (orgBlockerLocks.get(orgId) === cleanup) {
                orgBlockerLocks.delete(orgId);
            }
        }
    );
    orgBlockerLocks.set(orgId, cleanup);
    return next;
}

export async function addBlocker(input: BlockerInput): Promise<ITask> {
    const { taskId, blockerId, orgId, actorId, req = null } = input;

    if (taskId === blockerId) {
        throw new AppError('A task cannot block itself', 409, 'BLOCKER_CYCLE');
    }

    const updated = await withOrgBlockerLock(orgId, async () => {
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

        const saved = await Task.findOneAndUpdate(
            { _id: taskId, orgId, archivedAt: null },
            {
                $addToSet: { blockedBy: blocker._id },
                $inc: { version: 1 },
            },
            { new: true }
        );

        if (!saved) {
            throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
        }

        return saved;
    });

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

    emitProjectEventSafe(updated.projectId.toString(), 'task_updated', {
        taskId: updated._id.toString(),
        projectId: updated.projectId.toString(),
        version: updated.version,
        changedFields: ['blockedBy'],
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

    emitProjectEventSafe(updated.projectId.toString(), 'task_updated', {
        taskId: updated._id.toString(),
        projectId: updated.projectId.toString(),
        version: updated.version,
        changedFields: ['blockedBy'],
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

async function ensureActiveOrgMember(userId: string, orgId: string): Promise<void> {
    const exists = await User.exists({
        _id: userId,
        isActive: true,
        'organizations.orgId': orgId,
    });
    if (!exists) {
        throw new AppError(
            'Assignee must be an active member of this organization',
            400,
            'INVALID_ORG_MEMBER'
        );
    }
}

export interface CreateTaskInput {
    projectId: string;
    orgId: string;
    actorId: string;
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    assigneeId?: string | null;
    labels?: string[];
    estimateHours?: number;
    dueDate?: string | null;
    req?: Request | null;
}

export async function createTask(input: CreateTaskInput) {
    const {
        projectId,
        orgId,
        actorId,
        title,
        description = '',
        status = 'backlog',
        priority = 'none',
        assigneeId = null,
        labels = [],
        estimateHours = 0,
        dueDate = null,
        req = null,
    } = input;

    const project = await Project.findOne({ _id: projectId, orgId }).select('_id key status').lean();
    if (!project) {
        throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }
    if (project.status === 'archived') {
        throw new AppError('Cannot create tasks in an archived project', 400, 'PROJECT_ARCHIVED');
    }

    if (assigneeId) {
        await ensureActiveOrgMember(assigneeId, orgId);
    }

    const [number, lastInCol] = await Promise.all([
        allocateNextTaskNumber(projectId, orgId),
        Task.findOne({ orgId, projectId, status, archivedAt: null })
            .sort({ order: -1 })
            .select('order')
            .lean(),
    ]);

    const order = generateKeyBetween(lastInCol?.order ?? null, null);
    const now = new Date();

    const created = await Task.create({
        orgId,
        projectId,
        number,
        title,
        description,
        status,
        priority,
        assigneeId,
        reporterId: actorId,
        labels,
        estimateHours,
        dueDate: dueDate ? new Date(dueDate) : null,
        order,
        startedAt: status === 'in_progress' ? now : null,
        completedAt: status === 'done' || status === 'canceled' ? now : null,
    });

    await createAuditLog({
        orgId,
        actorId,
        action: 'TASK_CREATED',
        entityType: 'TASK',
        entityId: created._id,
        details: {
            projectId,
            number: created.number,
            status: created.status,
            priority: created.priority,
        },
        req,
    });

    if (assigneeId && assigneeId !== actorId) {
        await notifyUser(
            assigneeId,
            orgId,
            `You were assigned ${project.key}-${created.number}: ${created.title}`,
            `/projects/${projectId}/tasks/${created._id.toString()}`,
            'INFO',
            null,
            null,
            'normal',
            `project:${projectId}`,
            project.key
        );
    }

    const [enriched] = await enrichTasksWithBlockState([created.toObject()], orgId);

    emitProjectEventSafe(projectId, 'task_created', {
        taskId: created._id.toString(),
        projectId,
        version: created.version,
        number: created.number,
        title: created.title,
        status: created.status,
        priority: created.priority,
        order: created.order,
    });

    return enriched;
}

export interface TaskQueryFilters {
    orgId: string;
    projectId?: string;
    status?: TaskStatus;
    assigneeId?: string;
    priority?: TaskPriority;
    label?: string;
    isBlocked?: 'true' | 'false';
    isGated?: 'true' | 'false';
    healthBelow?: number;
    dueBefore?: string;
    q?: string;
    sort?: 'order' | 'dueDate';
    isDecision?: 'true' | 'false';
    updatedAfter?: string;
    cursor?: string;
    limit?: number;
}

export interface ListTasksInput extends TaskQueryFilters {
    projectId: string;
}

async function queryTasksWithFilters(input: TaskQueryFilters) {
    const {
        projectId,
        orgId,
        status,
        assigneeId,
        priority,
        label,
        isBlocked,
        isGated,
        healthBelow,
        dueBefore,
        q,
        sort = 'order',
        isDecision,
        updatedAfter,
        cursor,
        limit = 50,
    } = input;

    const filter: Record<string, unknown> = { orgId, archivedAt: null };
    if (projectId) filter.projectId = projectId;
    if (status) filter.status = status;
    if (assigneeId) filter.assigneeId = assigneeId;
    if (priority) filter.priority = priority;
    if (label) filter.labels = label;
    if (dueBefore) filter.dueDate = { $lte: new Date(dueBefore) };
    if (isDecision !== undefined) filter.isDecision = isDecision === 'true';
    if (updatedAfter) filter.updatedAt = { $gt: new Date(updatedAfter) };
    if (healthBelow !== undefined) filter['healthScore.score'] = { $lt: healthBelow };
    if (q) filter.$text = { $search: q };

    const sortSpec: Record<string, 1 | -1> =
        sort === 'dueDate' ? { dueDate: 1, _id: 1 } : { order: 1, _id: 1 };

    const docs = await Task.find(filter).sort(sortSpec).lean();
    let items = await enrichTasksWithBlockState(docs, orgId);

    if (isBlocked !== undefined) {
        const wantBlocked = isBlocked === 'true';
        items = items.filter((item) => item.isBlocked === wantBlocked);
    }

    if (isGated !== undefined) {
        const wantGated = isGated === 'true';
        items = items.filter((item) => item.isGated === wantGated);
    }

    let startIndex = 0;
    if (cursor) {
        const idx = items.findIndex((item) => String(item._id) === cursor);
        if (idx >= 0) {
            startIndex = idx + 1;
        }
    }

    const page = items.slice(startIndex, startIndex + limit);
    const hasMore = startIndex + limit < items.length;
    const nextCursor = hasMore && page.length > 0 ? String(page[page.length - 1]._id) : null;

    return { tasks: page, nextCursor };
}

export async function listTasks(input: ListTasksInput) {
    const projectExists = await Project.exists({ _id: input.projectId, orgId: input.orgId });
    if (!projectExists) {
        throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }

    return queryTasksWithFilters(input);
}

export async function listOrgTasks(input: TaskQueryFilters) {
    return queryTasksWithFilters(input);
}

export async function getTaskById(taskId: string, orgId: string) {
    const task = await Task.findOne({ _id: taskId, orgId, archivedAt: null }).lean();
    if (!task) {
        throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
    }
    const [enriched] = await enrichTasksWithBlockState([task], orgId);
    return enriched;
}

export interface UpdateTaskInput {
    taskId: string;
    orgId: string;
    actorId: string;
    updates: {
        title?: string;
        description?: string;
        priority?: TaskPriority;
        assigneeId?: string | null;
        labels?: string[];
        estimateHours?: number;
        dueDate?: string | null;
        isDecision?: boolean;
    };
    req?: Request | null;
}

export async function updateTask(input: UpdateTaskInput) {
    const { taskId, orgId, actorId, updates, req = null } = input;

    const existing = await Task.findOne({ _id: taskId, orgId, archivedAt: null }).lean();
    if (!existing) {
        throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
    }

    if (updates.assigneeId) {
        await ensureActiveOrgMember(updates.assigneeId, orgId);
    }

    const setFields: Record<string, unknown> = {};
    if (updates.title !== undefined) setFields.title = updates.title;
    if (updates.description !== undefined) setFields.description = updates.description;
    if (updates.priority !== undefined) setFields.priority = updates.priority;
    if (updates.assigneeId !== undefined) setFields.assigneeId = updates.assigneeId;
    if (updates.labels !== undefined) setFields.labels = updates.labels;
    if (updates.estimateHours !== undefined) setFields.estimateHours = updates.estimateHours;
    if (updates.dueDate !== undefined) {
        setFields.dueDate = updates.dueDate ? new Date(updates.dueDate) : null;
    }
    if (updates.isDecision !== undefined) setFields.isDecision = updates.isDecision;

    const updated = await Task.findOneAndUpdate(
        { _id: taskId, orgId, archivedAt: null },
        {
            $set: setFields,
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
        action: 'TASK_UPDATED',
        entityType: 'TASK',
        entityId: updated._id,
        details: {
            changedFields: Object.keys(setFields),
            version: updated.version,
        },
        req,
    });

    const prevAssignee = existing.assigneeId ? existing.assigneeId.toString() : null;
    const nextAssignee = updates.assigneeId ?? prevAssignee;
    if (updates.assigneeId && nextAssignee !== prevAssignee && nextAssignee !== actorId) {
        const project = await Project.findOne({ _id: updated.projectId, orgId }).select('key').lean();
        if (project) {
            await notifyUser(
                nextAssignee,
                orgId,
                `You were assigned ${project.key}-${updated.number}: ${updated.title}`,
                `/projects/${updated.projectId.toString()}/tasks/${updated._id.toString()}`,
                'INFO',
                null,
                null,
                'normal',
                `project:${updated.projectId.toString()}`,
                project.key
            );
        }
    }

    const [enriched] = await enrichTasksWithBlockState([updated.toObject()], orgId);

    emitProjectEventSafe(updated.projectId.toString(), 'task_updated', {
        taskId: updated._id.toString(),
        projectId: updated.projectId.toString(),
        version: updated.version,
        changedFields: Object.keys(setFields),
    });

    return enriched;
}

export interface ArchiveTaskInput {
    taskId: string;
    orgId: string;
    actorId: string;
    userRole: UserRole;
    req?: Request | null;
}

export async function archiveTask(input: ArchiveTaskInput): Promise<ITask> {
    const { taskId, orgId, actorId, userRole, req = null } = input;

    const existing = await Task.findOne({ _id: taskId, orgId, archivedAt: null })
        .select('reporterId number')
        .lean();
    if (!existing) {
        throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
    }

    const isPrivileged = userRole === 'ADMIN' || userRole === 'MANAGER';
    const isReporter = existing.reporterId.toString() === actorId;
    if (!isPrivileged && !isReporter) {
        throw new AppError(
            'Only admins, managers, or the task reporter can archive this task',
            403,
            'FORBIDDEN'
        );
    }

    const updated = await Task.findOneAndUpdate(
        { _id: taskId, orgId, archivedAt: null },
        {
            $set: { archivedAt: new Date() },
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
        action: 'TASK_ARCHIVED',
        entityType: 'TASK',
        entityId: updated._id,
        details: {
            number: updated.number,
            version: updated.version,
        },
        req,
    });

    await notifyUnblockedDownstreamTasks(
        updated._id.toString(),
        updated.projectId.toString(),
        orgId
    );

    emitProjectEventSafe(updated.projectId.toString(), 'task_deleted', {
        taskId: updated._id.toString(),
        projectId: updated.projectId.toString(),
        version: updated.version,
    });

    return updated;
}

export async function getMoveWarnings(task: ITask, orgId: string): Promise<string[]> {
    if (task.status !== 'in_progress' && task.status !== 'done') {
        return [];
    }
    if (!Array.isArray(task.blockedBy) || task.blockedBy.length === 0) {
        return [];
    }
    const openCount = await Task.countDocuments({
        _id: { $in: task.blockedBy },
        orgId,
        archivedAt: null,
        status: { $nin: ['done', 'canceled'] },
    });
    if (openCount > 0) {
        return [`Task moved while blocked by ${openCount} open blocker(s)`];
    }
    return [];
}
