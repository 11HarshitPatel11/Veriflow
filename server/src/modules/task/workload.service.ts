import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Task } from './task.model';
import { TenantRequest } from '../../types/tenantRequest';
import { objectIdSchema } from '../project/project.schemas';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const AppError = require('../../utils/AppError');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const User = require('../auth/user.model');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createAuditLog } = require('../audit/audit.service');

export const workloadQuerySchema = z.object({
    query: z
        .object({
            weekStart: z.string().datetime().optional(),
        })
        .strict(),
    params: z.object({}).strict().optional(),
    body: z.object({}).strict().optional(),
});

export const updateCapacitySchema = z.object({
    params: z
        .object({
            userId: objectIdSchema,
        })
        .strict(),
    query: z.object({}).strict().optional(),
    body: z
        .object({
            capacityHours: z.number().min(1).max(168),
        })
        .strict(),
});

export function getDefaultWeekStart(now: Date = new Date()): Date {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const day = d.getUTCDay(); // 0=Sun..6=Sat
    const diffToMonday = day === 0 ? -6 : 1 - day;
    d.setUTCDate(d.getUTCDate() + diffToMonday);
    return d;
}

export async function getOrgWorkload(orgId: string, weekStartIso?: string) {
    const weekStart = weekStartIso ? new Date(weekStartIso) : getDefaultWeekStart();
    const weekEnd = new Date(weekStart.getTime() + 7 * 86_400_000);

    const [users, tasks] = await Promise.all([
        User.find({ isActive: true, 'organizations.orgId': orgId })
            .select('name email organizations')
            .lean(),
        Task.find({
            orgId,
            archivedAt: null,
            status: { $nin: ['done', 'canceled'] },
            assigneeId: { $ne: null },
            $or: [
                { dueDate: { $gte: weekStart, $lt: weekEnd } },
                { status: 'in_progress', dueDate: null },
            ],
        })
            .select('assigneeId estimateHours')
            .lean(),
    ]);

    const statsByUser = new Map<string, { allocatedHours: number; taskCount: number }>();
    for (const t of tasks) {
        if (!t.assigneeId) continue;
        const uid = t.assigneeId.toString();
        const prev = statsByUser.get(uid) || { allocatedHours: 0, taskCount: 0 };
        prev.allocatedHours += Number(t.estimateHours || 0);
        prev.taskCount += 1;
        statsByUser.set(uid, prev);
    }

    const members = (users as Array<{
        _id: { toString(): string };
        name: string;
        email: string;
        organizations: Array<{ orgId: { toString(): string }; role: string; capacityHours?: number }>;
    }>).map((u) => {
        const uid = u._id.toString();
        const membership = (u.organizations || []).find((o) => o.orgId.toString() === orgId);
        const capacityHours =
            membership && typeof membership.capacityHours === 'number'
                ? membership.capacityHours
                : 40;
        const stats = statsByUser.get(uid) || { allocatedHours: 0, taskCount: 0 };
        const allocatedHours = Number(stats.allocatedHours.toFixed(2));
        const loadPercent =
            capacityHours > 0
                ? Number(((allocatedHours / capacityHours) * 100).toFixed(1))
                : 0;

        return {
            userId: uid,
            name: u.name,
            email: u.email,
            role: membership?.role || 'EMPLOYEE',
            capacityHours,
            allocatedHours,
            loadPercent,
            taskCount: stats.taskCount,
            overCapacity: allocatedHours > capacityHours,
        };
    });

    return {
        weekStart: weekStart.toISOString(),
        weekEnd: weekEnd.toISOString(),
        members,
    };
}

export async function updateMemberCapacity(input: {
    orgId: string;
    targetUserId: string;
    actorId: string;
    capacityHours: number;
    req?: Request | null;
}) {
    const { orgId, targetUserId, actorId, capacityHours, req = null } = input;

    const updated = await User.findOneAndUpdate(
        { _id: targetUserId, isActive: true, 'organizations.orgId': orgId },
        { $set: { 'organizations.$.capacityHours': capacityHours } },
        { new: true }
    ).select('_id');

    if (!updated) {
        throw new AppError('Active organization member not found', 404, 'MEMBER_NOT_FOUND');
    }

    await createAuditLog({
        orgId,
        actorId,
        action: 'MEMBER_CAPACITY_UPDATED',
        entityType: 'USER',
        entityId: targetUserId,
        details: { capacityHours },
        req,
    });

    return { userId: targetUserId, capacityHours };
}

export async function getWorkloadController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const result = await getOrgWorkload(
            tReq.orgId!,
            tReq.query.weekStart as string | undefined
        );
        res.status(200).json({ status: 'success', data: result });
    } catch (err) {
        next(err);
    }
}

export async function updateMemberCapacityController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const result = await updateMemberCapacity({
            orgId: tReq.orgId!,
            targetUserId: tReq.params.userId as string,
            actorId: tReq.user!._id.toString(),
            capacityHours: tReq.body.capacityHours,
            req: tReq,
        });
        res.status(200).json({ status: 'success', data: result });
    } catch (err) {
        next(err);
    }
}
