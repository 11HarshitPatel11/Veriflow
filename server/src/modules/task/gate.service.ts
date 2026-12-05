import path from 'path';
import { Request, Response, NextFunction } from 'express';
import { TenantRequest } from '../../types/tenantRequest';
import { Task } from './task.model';
import { Project } from '../project/project.model';
import { enrichTasksWithBlockState } from './task.service';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const AppError = require('../../utils/AppError');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Workflow = require('../workflow/workflow.model');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createAuditLog } = require('../audit/audit.service');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { notifyUser } = require('../notification/notification.service');

function emitProjectEventSafe(
    projectId: string,
    payload: Record<string, unknown>
): void {
    try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { emitProjectEvent } = require(path.resolve(__dirname, '../../../src/socket'));
        if (typeof emitProjectEvent === 'function') {
            emitProjectEvent(projectId, 'task_updated', payload);
        }
    } catch {
        // Socket.io may not be initialized in unit tests
    }
}

export async function addTaskGateController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const taskId = tReq.params.id as string;
        const orgId = tReq.orgId!;
        const actorId = tReq.user!._id.toString();
        const { workflowId } = tReq.body as { workflowId: string };

        const [task, wf] = await Promise.all([
            Task.findOne({ _id: taskId, orgId, archivedAt: null }).lean(),
            Workflow.findOne({ _id: workflowId, orgId }).lean(),
        ]);

        if (!task) {
            throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
        }
        if (task.status !== 'in_review') {
            throw new AppError(
                'Approval gate can only be added to a task in "in_review"',
                400,
                'GATE_REQUIRES_IN_REVIEW'
            );
        }
        if (task.gate?.workflowId && !task.gate?.resolvedAt) {
            throw new AppError('Task already has an active gate', 409, 'GATE_ALREADY_EXISTS');
        }
        if (!wf) {
            throw new AppError('Workflow not found in this organization', 404, 'WORKFLOW_NOT_FOUND');
        }
        if (wf.type !== 'APPROVAL' || !['SUBMITTED', 'APPROVED'].includes(wf.status)) {
            throw new AppError(
                'Gate workflow must be of type APPROVAL with status SUBMITTED or APPROVED',
                400,
                'INVALID_GATE_WORKFLOW'
            );
        }

        const now = new Date();
        const gateDoc = {
            workflowId: wf._id,
            requiredStatus: 'APPROVED' as const,
            openedAt: now,
            ...(wf.status === 'APPROVED'
                ? {
                      resolvedAt: now,
                      resolvedBy: actorId,
                      resolutionReason: 'APPROVED' as const,
                  }
                : {}),
        };

        const updated = await Task.findOneAndUpdate(
            {
                _id: taskId,
                orgId,
                status: 'in_review',
                archivedAt: null,
            },
            {
                $set: { gate: gateDoc },
                $inc: { version: 1 },
            },
            { new: true }
        );

        if (!updated) {
            throw new AppError('Task could not be gated due to concurrent update', 409, 'VERSION_CONFLICT');
        }

        await createAuditLog({
            orgId,
            actorId,
            action: 'GATE_ADDED',
            entityType: 'TASK',
            entityId: updated._id,
            details: {
                workflowId,
                workflowTitle: wf.title,
                version: updated.version,
            },
            req: tReq,
        });

        emitProjectEventSafe(updated.projectId.toString(), {
            taskId: updated._id.toString(),
            projectId: updated.projectId.toString(),
            version: updated.version,
            changedFields: ['gate'],
        });

        const [enriched] = await enrichTasksWithBlockState([updated.toObject()], orgId);
        res.status(200).json({ status: 'success', data: { task: enriched } });
    } catch (err) {
        next(err);
    }
}

export async function removeTaskGateController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const taskId = tReq.params.id as string;
        const orgId = tReq.orgId!;
        const actorId = tReq.user!._id.toString();

        const task = await Task.findOne({ _id: taskId, orgId, archivedAt: null }).lean();
        if (!task) {
            throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
        }
        if (!task.gate?.workflowId) {
            throw new AppError('Task does not have an approval gate', 404, 'GATE_NOT_FOUND');
        }

        const wf = await Workflow.findOne({ _id: task.gate.workflowId, orgId })
            .select('status')
            .lean();
        if (wf?.status === 'APPROVED' || task.gate.resolutionReason === 'APPROVED') {
            throw new AppError(
                'Cannot remove gate after linked workflow is APPROVED',
                409,
                'GATE_ALREADY_APPROVED'
            );
        }

        const updated = await Task.findOneAndUpdate(
            { _id: taskId, orgId, archivedAt: null },
            {
                $unset: { gate: 1 },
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
            action: 'GATE_REMOVED',
            entityType: 'TASK',
            entityId: updated._id,
            details: {
                workflowId: task.gate.workflowId.toString(),
                version: updated.version,
            },
            req: tReq,
        });

        emitProjectEventSafe(updated.projectId.toString(), {
            taskId: updated._id.toString(),
            projectId: updated.projectId.toString(),
            version: updated.version,
            changedFields: ['gate'],
        });

        const [enriched] = await enrichTasksWithBlockState([updated.toObject()], orgId);
        res.status(200).json({ status: 'success', data: { task: enriched } });
    } catch (err) {
        next(err);
    }
}

export async function resolveGatesForWorkflow(input: {
    workflowId: string;
    orgId: string;
    status: 'APPROVED' | 'REJECTED';
    actorId: string;
}): Promise<number> {
    const { workflowId, orgId, status, actorId } = input;

    const gatedTasks = await Task.find({
        orgId,
        'gate.workflowId': workflowId,
        'gate.resolvedAt': null,
        archivedAt: null,
    })
        .select('_id projectId number assigneeId version')
        .lean();

    if (gatedTasks.length === 0) return 0;

    const now = new Date();
    const res = await Task.updateMany(
        {
            orgId,
            'gate.workflowId': workflowId,
            'gate.resolvedAt': null,
            archivedAt: null,
        },
        {
            $set: {
                'gate.resolvedAt': now,
                'gate.resolvedBy': actorId,
                'gate.resolutionReason': status,
            },
            $inc: { version: 1 },
        }
    );

    if (!res.modifiedCount) return 0;

    const projectIds = Array.from(new Set(gatedTasks.map((t) => t.projectId.toString())));
    const projects = await Project.find({ _id: { $in: projectIds }, orgId })
        .select('_id key')
        .lean();
    const keyByProject = new Map(projects.map((p) => [p._id.toString(), p.key]));

    for (const t of gatedTasks) {
        const pid = t.projectId.toString();
        const key = keyByProject.get(pid) || 'TASK';
        emitProjectEventSafe(pid, {
            taskId: t._id.toString(),
            projectId: pid,
            version: (t.version || 1) + 1,
            changedFields: ['gate'],
        });

        if (t.assigneeId) {
            const msg =
                status === 'APPROVED'
                    ? `Gate cleared: ${key}-${t.number} is ready to move to Done`
                    : `Gate rejected: ${key}-${t.number} can proceed (workflow was rejected)`;
            await notifyUser(
                t.assigneeId.toString(),
                orgId,
                msg,
                `/projects/${pid}?task=${key}-${t.number}`,
                status === 'APPROVED' ? 'SUCCESS' : 'WARNING',
                null,
                null,
                'urgent',
                null
            );
        }
    }

    return res.modifiedCount;
}
