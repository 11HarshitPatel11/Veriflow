import path from 'path';
import { NotificationPreference, getOrCreatePreference, NotificationPriority, NotificationChannel } from './notificationPreference.model';
import { Types } from 'mongoose';

const srcDir = path.resolve(__dirname, '../../../src');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Notification = require(path.join(srcDir, 'modules/notification/notification.model'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const User = require(path.join(srcDir, 'modules/auth/user.model'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getEmailQueue } = require(path.join(srcDir, 'queues/email.queue'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { sendEmail, sendApprovalRequestEmail, sendApprovalConfirmedEmail } = require(path.join(srcDir, 'services/email.service'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getIO } = require(path.join(srcDir, 'socket'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const logger = require(path.join(srcDir, 'utils/logger'));

export interface DispatchNotificationInput {
    userId: string;
    orgId: string;
    type?: 'INFO' | 'WARNING' | 'SUCCESS' | 'ACTION_REQUIRED';
    message: string;
    link?: string;
    entityId?: string | null;
    entityType?: string | null;
    priority?: NotificationPriority;
    batchKey?: string | null;
    batchLabel?: string | null;
    workflow?: Record<string, unknown> | null;
    level?: number | null;
    action?: string | null;
}

export interface DelayedEmailJobPayload {
    name: string;
    jobId: string;
    delayMs: number;
    data: Record<string, unknown>;
}

export interface DispatchOptions {
    now?: Date;
    enqueueDelayedJob?: (job: DelayedEmailJobPayload) => Promise<void>;
}

function getLocalTimeParts(date: Date, timezone: string): { hour: number; minute: number; second: number } {
    try {
        const fmt = new Intl.DateTimeFormat('en-US', {
            timeZone: timezone || 'UTC',
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric',
            hour12: false,
        });
        const parts = fmt.formatToParts(date);
        const getNum = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
        return {
            hour: getNum('hour') % 24,
            minute: getNum('minute'),
            second: getNum('second'),
        };
    } catch {
        return {
            hour: date.getUTCHours(),
            minute: date.getUTCMinutes(),
            second: date.getUTCSeconds(),
        };
    }
}

export function isWithinQuietHours(
    now: Date,
    quietHoursStart: number,
    quietHoursEnd: number,
    timezone: string = 'UTC'
): boolean {
    if (quietHoursStart === quietHoursEnd) return false;
    const { hour } = getLocalTimeParts(now, timezone);
    if (quietHoursStart < quietHoursEnd) {
        return hour >= quietHoursStart && hour < quietHoursEnd;
    }
    return hour >= quietHoursStart || hour < quietHoursEnd;
}

export function computeQuietHoursEndDelayMs(
    now: Date,
    quietHoursEnd: number,
    timezone: string = 'UTC'
): number {
    const { hour, minute, second } = getLocalTimeParts(now, timezone);
    const currentSec = hour * 3600 + minute * 60 + second;
    let targetSec = quietHoursEnd * 3600;
    if (targetSec <= currentSec) {
        targetSec += 24 * 3600;
    }
    return (targetSec - currentSec) * 1000;
}

function emitNotificationSafe(userId: string, orgId: string, notificationDoc: Record<string, unknown>): void {
    try {
        const io = getIO();
        if (!io) return;
        io.to(`org_${orgId}`).emit('new_notification', {
            userId,
            orgId,
            notification: notificationDoc,
        });
    } catch {
        // Socket may not be initialized in unit tests
    }
}

async function defaultEnqueueDelayedJob(job: DelayedEmailJobPayload): Promise<void> {
    const queue = getEmailQueue();
    if (queue) {
        await queue.add(job.name, job.data, {
            delay: Math.max(0, job.delayMs),
            jobId: job.jobId,
        });
        return;
    }

    // In test/no-Redis mode, only send immediate (delayMs === 0) emails directly if needed
    if (job.delayMs === 0 && job.data.to) {
        const { to, subject, html, workflow, level, action, user } = job.data as {
            to: string;
            subject: string;
            html: string;
            workflow?: Record<string, unknown>;
            level?: number;
            action?: string;
            user?: Record<string, unknown>;
        };
        if (workflow && action === 'APPROVE') {
            await sendApprovalConfirmedEmail(to, user, workflow, 'APPROVE').catch(() => {});
        } else if (workflow && action === 'REJECT') {
            await sendApprovalConfirmedEmail(to, user, workflow, 'REJECT').catch(() => {});
        } else if (workflow && level) {
            await sendApprovalRequestEmail(to, user, workflow, level).catch(() => {});
        } else {
            await sendEmail(to, subject, html).catch(() => {});
        }
    }
}

function buildEmailHtml(userName: string, message: string, link?: string): string {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const targetUrl = link ? `${appUrl}${link}` : appUrl;
    return `<div style="font-family:Arial,sans-serif;padding:24px;max-width:600px;margin:0 auto;background:#121826;color:#F2F5FB;border-radius:12px;"><p style="margin:0 0 12px;">Hello ${userName || 'there'},</p><p style="margin:0 0 20px;">${message}</p><p style="margin:0;"><a href="${targetUrl}" style="display:inline-block;padding:10px 20px;background:#2A66FF;color:#FFFFFF;text-decoration:none;border-radius:8px;font-weight:bold;">Open in Veriflow</a></p></div>`;
}

export async function dispatchNotification(
    input: DispatchNotificationInput,
    opts: DispatchOptions = {}
) {
    const now = opts.now || new Date();
    const enqueue = opts.enqueueDelayedJob || defaultEnqueueDelayedJob;
    const type = input.type || 'INFO';

    const pref = await getOrCreatePreference(input.userId, input.orgId);
    const override = pref.preferences?.[type];
    const effectivePriority: NotificationPriority = override?.priority || input.priority || 'normal';
    const effectiveChannel: NotificationChannel =
        override?.channel || (pref.emailEnabled ? 'both' : 'in_app');

    // Low priority: store for digest only, never standalone in-app/email
    if (effectivePriority === 'low') {
        const doc = await Notification.create({
            userId: input.userId,
            orgId: input.orgId,
            type,
            message: input.message,
            link: input.link,
            entityId: input.entityId ? new Types.ObjectId(input.entityId) : null,
            entityType: input.entityType || null,
            priority: 'low',
            channel: 'email',
            deliveredAt: null,
        });
        return {
            notificationId: doc._id,
            priority: 'low' as const,
            deliveredInApp: false,
            emailDeferred: false,
            deferredToDigest: true,
        };
    }

    const shouldSendEmail = pref.emailEnabled && effectiveChannel !== 'in_app';
    const userDoc = shouldSendEmail ? await User.findById(input.userId).lean() : null;

    // Normal priority with batchKey: group inside batchWindowMinutes
    if (effectivePriority === 'normal' && input.batchKey) {
        const windowMs = (pref.batchWindowMinutes || 60) * 60_000;
        const existingBatch = await Notification.findOne({
            userId: input.userId,
            orgId: input.orgId,
            batchKey: input.batchKey,
            batchExpiresAt: { $gt: now },
            isRead: false,
        });

        let doc;
        let windowExpiresAt: Date;

        if (existingBatch) {
            const nextCount = (existingBatch.batchCount || 1) + 1;
            const label = input.batchLabel || input.batchKey;
            const groupedMessage = `${nextCount} updates in ${label}`;
            doc = await Notification.findOneAndUpdate(
                { _id: existingBatch._id },
                {
                    $inc: { batchCount: 1 },
                    $set: {
                        message: groupedMessage,
                        deliveredAt: now,
                        link: input.link || existingBatch.link,
                    },
                },
                { new: true }
            );
            windowExpiresAt = existingBatch.batchExpiresAt || new Date(now.getTime() + windowMs);
        } else {
            windowExpiresAt = new Date(now.getTime() + windowMs);
            doc = await Notification.create({
                userId: input.userId,
                orgId: input.orgId,
                type,
                message: input.message,
                link: input.link,
                entityId: input.entityId ? new Types.ObjectId(input.entityId) : null,
                entityType: input.entityType || null,
                priority: 'normal',
                batchKey: input.batchKey,
                batchExpiresAt: windowExpiresAt,
                batchCount: 1,
                channel: effectiveChannel,
                deliveredAt: now,
            });
        }

        emitNotificationSafe(input.userId, input.orgId, doc.toObject ? doc.toObject() : doc);

        if (shouldSendEmail && userDoc?.email) {
            const batchWindowBucket = Math.floor(windowExpiresAt.getTime() / Math.max(windowMs, 1));
            const jobId = `batch_${input.userId}_${input.orgId}_${input.batchKey}_${batchWindowBucket}`;
            const quietDelay = isWithinQuietHours(
                windowExpiresAt,
                pref.quietHoursStart,
                pref.quietHoursEnd,
                pref.timezone
            )
                ? computeQuietHoursEndDelayMs(windowExpiresAt, pref.quietHoursEnd, pref.timezone)
                : 0;
            const delayMs = Math.max(0, windowExpiresAt.getTime() - now.getTime()) + quietDelay;

            await enqueue({
                name: 'smart-batch-email',
                jobId,
                delayMs,
                data: {
                    notificationId: doc._id.toString(),
                    userId: input.userId,
                    orgId: input.orgId,
                    to: userDoc.email,
                    subject: `Veriflow activity summary (${input.batchLabel || input.batchKey})`,
                    html: buildEmailHtml(userDoc.name, doc.message, doc.link),
                },
            });
        }

        return {
            notificationId: doc._id,
            priority: 'normal' as const,
            deliveredInApp: true,
            batched: true,
            emailDeferred: shouldSendEmail,
            deferredToDigest: false,
        };
    }

    // Urgent (or unbatched normal): deliver in-app immediately
    const doc = await Notification.create({
        userId: input.userId,
        orgId: input.orgId,
        type,
        message: input.message,
        link: input.link,
        entityId: input.entityId ? new Types.ObjectId(input.entityId) : null,
        entityType: input.entityType || null,
        priority: effectivePriority,
        channel: effectiveChannel,
        deliveredAt: now,
    });

    emitNotificationSafe(input.userId, input.orgId, doc.toObject ? doc.toObject() : doc);

    let emailDeferred = false;
    if (shouldSendEmail && userDoc?.email) {
        const inQuiet = isWithinQuietHours(
            now,
            pref.quietHoursStart,
            pref.quietHoursEnd,
            pref.timezone
        );
        const delayMs = inQuiet
            ? computeQuietHoursEndDelayMs(now, pref.quietHoursEnd, pref.timezone)
            : 0;
        emailDeferred = inQuiet;

        await enqueue({
            name: 'smart-email',
            jobId: `notif_${doc._id.toString()}`,
            delayMs,
            data: {
                notificationId: doc._id.toString(),
                to: userDoc.email,
                user: { name: userDoc.name, email: userDoc.email },
                subject: `Veriflow Notification: ${type}`,
                html: buildEmailHtml(userDoc.name, input.message, input.link),
                workflow: input.workflow || undefined,
                level: input.level || undefined,
                action: input.action || undefined,
            },
        });
    }

    return {
        notificationId: doc._id,
        priority: effectivePriority,
        deliveredInApp: true,
        emailDeferred,
        deferredToDigest: false,
    };
}

export async function dispatchToRole(params: {
    orgId: string;
    role: string;
    message: string;
    link?: string;
    type?: 'INFO' | 'WARNING' | 'SUCCESS' | 'ACTION_REQUIRED';
    priority?: NotificationPriority;
    batchKey?: string | null;
    batchLabel?: string | null;
    workflow?: Record<string, unknown> | null;
    level?: number | null;
}) {
    try {
        const users = await User.find({
            'organizations.orgId': params.orgId,
            'organizations.role': { $in: [params.role, 'ADMIN'] },
        }).populate('delegatedTo');

        const seen = new Set<string>();
        const targets: Array<{ _id: Types.ObjectId }> = [];
        for (const u of users) {
            const idStr = u._id.toString();
            if (!seen.has(idStr)) {
                seen.add(idStr);
                targets.push(u);
            }
            if (u.delegationActive && u.delegatedTo) {
                const delId = u.delegatedTo._id.toString();
                if (!seen.has(delId)) {
                    seen.add(delId);
                    targets.push(u.delegatedTo);
                }
            }
        }

        for (const target of targets) {
            await dispatchNotification({
                userId: target._id.toString(),
                orgId: params.orgId.toString(),
                type: params.type || 'INFO',
                message: params.message,
                link: params.link,
                priority: params.priority,
                batchKey: params.batchKey,
                batchLabel: params.batchLabel,
                workflow: params.workflow,
                level: params.level,
            });
        }
    } catch (err) {
        logger.error(`Notification Error in dispatchToRole: ${(err as Error).message}`);
    }
}

export { NotificationPreference };
