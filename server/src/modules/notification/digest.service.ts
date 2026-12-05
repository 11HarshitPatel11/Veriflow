import path from 'path';
import mongoose, { Schema, Document, Types } from 'mongoose';
import { Queue, Worker } from 'bullmq';
import { NotificationPreference } from './notificationPreference.model';
import { Task } from '../task/task.model';
import { enrichTasksWithBlockState } from '../task/task.service';

const srcDir = path.resolve(__dirname, '../../../src');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Notification = require(path.join(srcDir, 'modules/notification/notification.model'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const User = require(path.join(srcDir, 'modules/auth/user.model'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Workflow = require(path.join(srcDir, 'modules/workflow/workflow.model'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { Project } = require('../project/project.model');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getEmailQueue } = require(path.join(srcDir, 'queues/email.queue'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { sendEmail } = require(path.join(srcDir, 'services/email.service'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const logger = require(path.join(srcDir, 'utils/logger'));

export interface IDigestLog extends Document {
    userId: Types.ObjectId;
    orgId: Types.ObjectId;
    localDate: string;
    sentAt: Date;
    itemCount: number;
}

const digestLogSchema = new Schema<IDigestLog>(
    {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
        localDate: { type: String, required: true },
        sentAt: { type: Date, required: true },
        itemCount: { type: Number, required: true, min: 0 },
    },
    { timestamps: true }
);

digestLogSchema.index({ userId: 1, orgId: 1, localDate: 1 }, { unique: true });

export const DigestLog =
    (mongoose.models.DigestLog as mongoose.Model<IDigestLog>) ||
    mongoose.model<IDigestLog>('DigestLog', digestLogSchema);

function getLocalHourAndDate(now: Date, timezone: string): { hour: number; localDate: string } {
    try {
        const hourFmt = new Intl.DateTimeFormat('en-US', {
            timeZone: timezone || 'UTC',
            hour: 'numeric',
            hour12: false,
        });
        const hour = Number(hourFmt.format(now)) % 24;
        const dateFmt = new Intl.DateTimeFormat('en-CA', {
            timeZone: timezone || 'UTC',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        });
        return { hour, localDate: dateFmt.format(now) };
    } catch {
        return {
            hour: now.getUTCHours(),
            localDate: now.toISOString().slice(0, 10),
        };
    }
}

export interface DigestEmailTemplateInput {
    userName: string;
    completedCount: number;
    overdueTasks: Array<{ key: string; title: string }>;
    blockedTasks: Array<{ key: string; title: string; hours: number }>;
    criticalHealthTasks: Array<{ key: string; title: string; score: number }>;
    pendingApprovals: Array<{ title: string }>;
    lowPriorityCount: number;
    appUrl: string;
}

export function renderDigestEmailHtml(data: DigestEmailTemplateInput): string {
    const renderList = (items: string[], emptyText: string) =>
        items.length === 0
            ? `<p style="margin:0;color:#AEB8CF;font-size:13px;">${emptyText}</p>`
            : `<ul style="margin:0;padding-left:18px;color:#FFFFFF;font-size:14px;line-height:1.6;">${items
                  .map((it) => `<li>${it}</li>`)
                  .join('')}</ul>`;

    return `
<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;background:#121826;color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #2B3858;">
  <div style="background:#2A66FF;padding:24px 28px;">
    <p style="margin:0 0 6px;font-size:11px;font-weight:bold;letter-spacing:0.12em;text-transform:uppercase;color:#FFFFFF;">Veriflow Auto Digest</p>
    <h1 style="margin:0;font-size:22px;color:#FFFFFF;">Good morning, ${data.userName}</h1>
  </div>
  <div style="padding:24px 28px;">
    <p style="margin:0 0 18px;font-size:14px;color:#FFFFFF;">
      Completed this week: <strong>${data.completedCount}</strong> tasks · Low-priority updates bundled: <strong>${data.lowPriorityCount}</strong>
    </p>
    <div style="background:#1C2640;border:1px solid #2B3858;border-radius:12px;padding:16px;margin-bottom:16px;">
      <h2 style="margin:0 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:0.08em;color:#FF7A6B;">Overdue (${data.overdueTasks.length})</h2>
      ${renderList(
          data.overdueTasks.map((t) => `<strong>${t.key}</strong> — ${t.title}`),
          'No overdue tasks.'
      )}
    </div>
    <div style="background:#1C2640;border:1px solid #2B3858;border-radius:12px;padding:16px;margin-bottom:16px;">
      <h2 style="margin:0 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:0.08em;color:#FF7A6B;">Blocked &gt; 48h (${data.blockedTasks.length})</h2>
      ${renderList(
          data.blockedTasks.map((t) => `<strong>${t.key}</strong> — ${t.title} (${t.hours}h)`),
          'No tasks blocked over 48h.'
      )}
    </div>
    <div style="background:#1C2640;border:1px solid #2B3858;border-radius:12px;padding:16px;margin-bottom:16px;">
      <h2 style="margin:0 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:0.08em;color:#FF7A6B;">Health Critical &lt; 70 (${data.criticalHealthTasks.length})</h2>
      ${renderList(
          data.criticalHealthTasks.map((t) => `<strong>${t.key}</strong> — ${t.title} (${t.score}/100)`),
          'All tasks healthy.'
      )}
    </div>
    <div style="background:#1C2640;border:1px solid #2B3858;border-radius:12px;padding:16px;margin-bottom:24px;">
      <h2 style="margin:0 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:0.08em;color:#2A66FF;">Pending Approvals (${data.pendingApprovals.length})</h2>
      ${renderList(
          data.pendingApprovals.map((w) => w.title),
          'No pending approvals.'
      )}
    </div>
    <div style="text-align:center;">
      <a href="${data.appUrl}/dashboard" style="display:inline-block;padding:12px 24px;background:#2A66FF;color:#FFFFFF;text-decoration:none;border-radius:10px;font-weight:bold;">Open Overview</a>
    </div>
  </div>
</div>`.trim();
}

export interface ProcessDigestsOptions {
    now?: Date;
    ignoreHourCheck?: boolean;
    sendDigestEmail?: (payload: {
        to: string;
        subject: string;
        html: string;
        idempotencyKey: string;
    }) => Promise<void>;
}

export async function processAutoDigests(opts: ProcessDigestsOptions = {}) {
    const startMs = Date.now();
    const now = opts.now || new Date();
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);

    const pendingLowRows = await Notification.aggregate([
        { $match: { priority: 'low', deliveredAt: null } },
        { $group: { _id: { userId: '$userId', orgId: '$orgId' }, count: { $sum: 1 } } },
    ]);

    let digestsSent = 0;
    let skipped = 0;

    for (const row of pendingLowRows) {
        const userId = String(row._id.userId);
        const orgId = String(row._id.orgId);
        const lowPriorityCount = Number(row.count || 0);
        if (lowPriorityCount === 0) {
            skipped += 1;
            continue;
        }

        const pref = await NotificationPreference.findOne({ userId, orgId }).lean();
        const emailEnabled = pref ? pref.emailEnabled : true;
        const timezone = pref?.timezone || 'UTC';

        if (!emailEnabled) {
            skipped += 1;
            continue;
        }

        const { hour, localDate } = getLocalHourAndDate(now, timezone);
        if (!opts.ignoreHourCheck && hour !== 7) {
            skipped += 1;
            continue;
        }

        const alreadySent = await DigestLog.exists({ userId, orgId, localDate });
        if (alreadySent) {
            skipped += 1;
            continue;
        }

        const user = await User.findById(userId).lean();
        if (!user?.email) {
            skipped += 1;
            continue;
        }

        const membership = (user.organizations || []).find(
            (m: { orgId: unknown; role: string }) => String(m.orgId) === orgId
        );
        const userRole = membership?.role || 'EMPLOYEE';

        const projects = await Project.find({ orgId, status: 'active' }).select('_id key').lean();
        const keyByProject = new Map(projects.map((p: { _id: unknown; key: string }) => [String(p._id), p.key]));

        const orgTasks = await Task.find({ orgId, archivedAt: null }).lean();
        const enrichedTasks = await enrichTasksWithBlockState(orgTasks, orgId);

        const completedCount = enrichedTasks.filter(
            (t) => t.status === 'done' && t.completedAt && new Date(t.completedAt) >= weekAgo
        ).length;

        const openTasks = enrichedTasks.filter((t) => t.status !== 'done' && t.status !== 'canceled');
        const overdueTasks = openTasks
            .filter((t) => t.dueDate && new Date(t.dueDate) < now)
            .map((t) => ({
                key: `${keyByProject.get(String(t.projectId)) || 'TASK'}-${t.number}`,
                title: t.title,
            }));

        const blockedTasks = openTasks
            .filter((t) => t.isBlocked && (t.blockedForHours || 0) > 48)
            .map((t) => ({
                key: `${keyByProject.get(String(t.projectId)) || 'TASK'}-${t.number}`,
                title: t.title,
                hours: Math.round(t.blockedForHours || 0),
            }));

        const criticalHealthTasks = openTasks
            .filter((t) => (t.healthScore?.score ?? 100) < 70)
            .map((t) => ({
                key: `${keyByProject.get(String(t.projectId)) || 'TASK'}-${t.number}`,
                title: t.title,
                score: t.healthScore?.score ?? 100,
            }));

        const submittedApprovals = await Workflow.find({
            orgId,
            type: 'APPROVAL',
            status: 'SUBMITTED',
        }).lean();

        const pendingApprovals = submittedApprovals
            .filter((wf: { approvalSteps?: Array<{ status: string; role: string }> }) => {
                const pendingStep = (wf.approvalSteps || []).find((s) => s.status === 'PENDING');
                return pendingStep && (userRole === 'ADMIN' || userRole === pendingStep.role);
            })
            .map((wf: { title: string }) => ({ title: wf.title }));

        const itemCount =
            overdueTasks.length +
            blockedTasks.length +
            criticalHealthTasks.length +
            pendingApprovals.length +
            lowPriorityCount;

        if (itemCount === 0) {
            skipped += 1;
            continue;
        }

        try {
            await DigestLog.create({ userId, orgId, localDate, sentAt: now, itemCount });
        } catch (err) {
            if ((err as { code?: number }).code === 11000) {
                skipped += 1;
                continue;
            }
            throw err;
        }

        const subject = `Veriflow weekly digest — ${itemCount} items need attention`;
        const html = renderDigestEmailHtml({
            userName: user.name || 'there',
            completedCount,
            overdueTasks,
            blockedTasks,
            criticalHealthTasks,
            pendingApprovals,
            lowPriorityCount,
            appUrl,
        });
        const idempotencyKey = `digest_${userId}_${orgId}_${localDate}`;

        if (opts.sendDigestEmail) {
            await opts.sendDigestEmail({ to: user.email, subject, html, idempotencyKey });
        } else {
            const q = getEmailQueue();
            if (q) {
                await q.add('auto-digest', { to: user.email, subject, html }, { jobId: idempotencyKey });
            } else {
                await sendEmail(user.email, subject, html);
            }
        }

        await Notification.updateMany(
            { userId, orgId, priority: 'low', deliveredAt: null },
            { $set: { deliveredAt: now, isRead: true } }
        );
        digestsSent += 1;
    }

    const durationMs = Date.now() - startMs;
    logger.info(
        `[AutoDigest] Run completed: digestsSent=${digestsSent}, skipped=${skipped}, durationMs=${durationMs}`
    );

    return { digestsSent, skipped, durationMs };
}

const DIGEST_QUEUE_NAME = 'smart-auto-digest';
let digestQueue: Queue | null = null;
let digestWorker: Worker | null = null;

function getRedisConn(): Record<string, unknown> | null {
    if (process.env.NODE_ENV === 'test' && !process.env.TEST_REDIS) return null;
    if (process.env.REDIS_URL) return { url: process.env.REDIS_URL };
    if (!process.env.REDIS_HOST) return null;
    return {
        host: process.env.REDIS_HOST,
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
    };
}

export async function initDigestJob(): Promise<boolean> {
    const conn = getRedisConn();
    if (!conn) return false;
    digestWorker = new Worker(
        DIGEST_QUEUE_NAME,
        async () => processAutoDigests(),
        { connection: conn as never, concurrency: 1 }
    );
    digestQueue = new Queue(DIGEST_QUEUE_NAME, { connection: conn as never });
    await digestQueue.upsertJobScheduler(
        'hourly-user-local-0700-digest',
        { pattern: '0 * * * *', tz: 'UTC' },
        { name: 'auto-digest-tick', data: {} }
    );
    return true;
}

export async function closeDigestJob(): Promise<void> {
    if (digestWorker) {
        await digestWorker.close();
        digestWorker = null;
    }
    if (digestQueue) {
        await digestQueue.close();
        digestQueue = null;
    }
}
