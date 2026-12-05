import { Request, Response, NextFunction } from 'express';
import { TenantRequest, UserRole } from '../../types/tenantRequest';
import * as taskService from './task.service';
import { TaskPriority, TaskStatus } from './task.model';

export async function createTaskController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const task = await taskService.createTask({
            projectId: tReq.params.id as string,
            orgId: tReq.orgId!,
            actorId: tReq.user!._id.toString(),
            title: tReq.body.title,
            description: tReq.body.description,
            status: tReq.body.status,
            priority: tReq.body.priority,
            assigneeId: tReq.body.assigneeId,
            labels: tReq.body.labels,
            estimateHours: tReq.body.estimateHours,
            dueDate: tReq.body.dueDate,
            req: tReq,
        });
        res.status(201).json({ status: 'success', data: { task } });
    } catch (err) {
        next(err);
    }
}

export async function listTasksController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const result = await taskService.listTasks({
            projectId: tReq.params.id as string,
            orgId: tReq.orgId!,
            status: tReq.query.status as TaskStatus | undefined,
            assigneeId: tReq.query.assigneeId as string | undefined,
            priority: tReq.query.priority as TaskPriority | undefined,
            label: tReq.query.label as string | undefined,
            isBlocked: tReq.query.isBlocked as 'true' | 'false' | undefined,
            isGated: tReq.query.isGated as 'true' | 'false' | undefined,
            healthBelow: tReq.query.healthBelow ? Number(tReq.query.healthBelow) : undefined,
            dueBefore: tReq.query.dueBefore as string | undefined,
            q: tReq.query.q as string | undefined,
            sort: tReq.query.sort as 'order' | 'dueDate' | undefined,
            isDecision: tReq.query.isDecision as 'true' | 'false' | undefined,
            updatedAfter: tReq.query.updatedAfter as string | undefined,
            cursor: tReq.query.cursor as string | undefined,
            limit: tReq.query.limit ? Number(tReq.query.limit) : undefined,
        });
        res.status(200).json({ status: 'success', data: result });
    } catch (err) {
        next(err);
    }
}

export async function listOrgTasksController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const result = await taskService.listOrgTasks({
            orgId: tReq.orgId!,
            status: tReq.query.status as TaskStatus | undefined,
            assigneeId: tReq.query.assigneeId as string | undefined,
            priority: tReq.query.priority as TaskPriority | undefined,
            label: tReq.query.label as string | undefined,
            isBlocked: tReq.query.isBlocked as 'true' | 'false' | undefined,
            isGated: tReq.query.isGated as 'true' | 'false' | undefined,
            healthBelow: tReq.query.healthBelow ? Number(tReq.query.healthBelow) : undefined,
            dueBefore: tReq.query.dueBefore as string | undefined,
            q: tReq.query.q as string | undefined,
            sort: tReq.query.sort as 'order' | 'dueDate' | undefined,
            isDecision: tReq.query.isDecision as 'true' | 'false' | undefined,
            updatedAfter: tReq.query.updatedAfter as string | undefined,
            cursor: tReq.query.cursor as string | undefined,
            limit: tReq.query.limit ? Number(tReq.query.limit) : undefined,
        });
        res.status(200).json({ status: 'success', data: result });
    } catch (err) {
        next(err);
    }
}

export async function getTaskController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const task = await taskService.getTaskById(tReq.params.id as string, tReq.orgId!);
        res.status(200).json({ status: 'success', data: { task } });
    } catch (err) {
        next(err);
    }
}

export async function updateTaskController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const task = await taskService.updateTask({
            taskId: tReq.params.id as string,
            orgId: tReq.orgId!,
            actorId: tReq.user!._id.toString(),
            updates: tReq.body,
            req: tReq,
        });
        res.status(200).json({ status: 'success', data: { task } });
    } catch (err) {
        next(err);
    }
}

export async function moveTaskController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const task = await taskService.moveTask({
            taskId: tReq.params.id as string,
            orgId: tReq.orgId!,
            actorId: tReq.user!._id.toString(),
            toStatus: tReq.body.toStatus,
            beforeId: tReq.body.beforeId,
            afterId: tReq.body.afterId,
            expectedVersion: tReq.body.expectedVersion,
            req: tReq,
        });
        const warnings = await taskService.getMoveWarnings(task, tReq.orgId!);
        res.status(200).json({
            status: 'success',
            data: {
                task,
                ...(warnings.length > 0 ? { warnings } : {}),
            },
        });
    } catch (err) {
        next(err);
    }
}

export async function archiveTaskController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const task = await taskService.archiveTask({
            taskId: tReq.params.id as string,
            orgId: tReq.orgId!,
            actorId: tReq.user!._id.toString(),
            userRole: tReq.userRole as UserRole,
            req: tReq,
        });
        res.status(200).json({ status: 'success', data: { task } });
    } catch (err) {
        next(err);
    }
}

export async function addBlockerController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const task = await taskService.addBlocker({
            taskId: tReq.params.id as string,
            blockerId: tReq.body.blockerId,
            orgId: tReq.orgId!,
            actorId: tReq.user!._id.toString(),
            req: tReq,
        });
        res.status(200).json({ status: 'success', data: { task } });
    } catch (err) {
        next(err);
    }
}

export async function removeBlockerController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const task = await taskService.removeBlocker({
            taskId: tReq.params.id as string,
            blockerId: tReq.params.blockerId as string,
            orgId: tReq.orgId!,
            actorId: tReq.user!._id.toString(),
            req: tReq,
        });
        res.status(200).json({ status: 'success', data: { task } });
    } catch (err) {
        next(err);
    }
}

export async function getBlockerGraphController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const graph = await taskService.getProjectBlockerGraph(
            tReq.params.id as string,
            tReq.orgId!
        );
        res.status(200).json({ status: 'success', data: graph });
    } catch (err) {
        next(err);
    }
}
