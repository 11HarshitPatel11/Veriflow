import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { TenantRequest } from '../../types/tenantRequest';
import {
    NotificationPreference,
    getOrCreatePreference,
    serializePreference,
} from './notificationPreference.model';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { protect } = require('../../middlewares/auth.middleware');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { tenantGuard } = require('../../middlewares/tenant.middleware');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const validate = require('../../middlewares/validate.middleware');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { logSecurityEvent } = require('../audit/audit.service');

const typeOverrideSchema = z
    .object({
        priority: z.enum(['urgent', 'normal', 'low']).optional(),
        channel: z.enum(['in_app', 'email', 'both']).optional(),
    })
    .strict();

const updateNotificationPreferenceSchema = z.object({
    params: z.object({}).strict().optional(),
    query: z.object({}).strict().optional(),
    body: z
        .object({
            quietHoursStart: z.number().int().min(0).max(23).optional(),
            quietHoursEnd: z.number().int().min(0).max(23).optional(),
            timezone: z
                .string()
                .trim()
                .min(1)
                .max(100)
                .refine((tz) => {
                    try {
                        Intl.DateTimeFormat(undefined, { timeZone: tz });
                        return true;
                    } catch {
                        return false;
                    }
                }, 'Invalid IANA timezone')
                .optional(),
            emailEnabled: z.boolean().optional(),
            batchWindowMinutes: z.number().int().min(15).max(240).optional(),
            preferences: z.record(z.string().min(1).max(64), typeOverrideSchema).optional(),
        })
        .strict(),
});

async function getPreferencesController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const preference = await getOrCreatePreference(tReq.user!._id.toString(), tReq.orgId!);
        res.status(200).json({ status: 'success', data: { preference } });
    } catch (err) {
        next(err);
    }
}

async function patchPreferencesController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const userId = tReq.user!._id.toString();
        const orgId = tReq.orgId!;
        const updates: Record<string, unknown> = {};
        if (tReq.body.quietHoursStart !== undefined) updates.quietHoursStart = tReq.body.quietHoursStart;
        if (tReq.body.quietHoursEnd !== undefined) updates.quietHoursEnd = tReq.body.quietHoursEnd;
        if (tReq.body.timezone !== undefined) updates.timezone = tReq.body.timezone;
        if (tReq.body.emailEnabled !== undefined) updates.emailEnabled = tReq.body.emailEnabled;
        if (tReq.body.batchWindowMinutes !== undefined) {
            updates.batchWindowMinutes = tReq.body.batchWindowMinutes;
        }
        if (tReq.body.preferences !== undefined) {
            updates.preferences = tReq.body.preferences;
        }

        const updated = await NotificationPreference.findOneAndUpdate(
            { userId, orgId },
            { $set: updates, $setOnInsert: { userId, orgId } },
            { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
        );

        await logSecurityEvent({
            orgId,
            actorId: userId,
            action: 'NOTIFICATION_PREFERENCE_UPDATED',
            entityType: 'USER',
            entityId: updated._id,
            details: { updatedFields: Object.keys(updates) },
            req: tReq,
        });

        res.status(200).json({ status: 'success', data: { preference: serializePreference(updated) } });
    } catch (err) {
        next(err);
    }
}

const router = Router();
router.use(protect, tenantGuard);
router.get('/', getPreferencesController);
router.patch('/', validate(updateNotificationPreferenceSchema), patchPreferencesController);

export = router;
