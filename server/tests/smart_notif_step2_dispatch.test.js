process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Notification = require('../src/modules/notification/notification.model');
const { NotificationPreference } = require('../dist/modules/notification/notificationPreference.model');
const {
    dispatchNotification,
    isWithinQuietHours,
    computeQuietHoursEndDelayMs,
} = require('../dist/modules/notification/smartDispatcher.service');

describe('Smart Notifications STEP 2: Smart Dispatch Rules, Batching & Quiet Hours', () => {
    let org;
    let user;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        org = await Organization.create({ name: 'Dispatch Org', nameLower: 'dispatch org', slug: 'dispatch-org' });
        user = await User.create({
            name: 'Bob', email: 'bob@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'ADMIN' }],
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('urgent notification delivers in_app immediately and defers email only during quiet hours', async () => {
        await NotificationPreference.create({
            userId: user._id,
            orgId: org._id,
            quietHoursStart: 22,
            quietHoursEnd: 8,
            timezone: 'UTC',
            emailEnabled: true,
        });

        // 23:00 UTC -> inside quiet hours (22..8)
        const quietNow = new Date('2026-12-05T23:00:00.000Z');
        expect(isWithinQuietHours(quietNow, 22, 8, 'UTC')).toBe(true);
        const delayMs = computeQuietHoursEndDelayMs(quietNow, 8, 'UTC');
        expect(delayMs).toBe(9 * 3600 * 1000); // 23:00 -> 08:00 = 9 hours

        const queued = [];
        const result = await dispatchNotification(
            {
                userId: user._id.toString(),
                orgId: org._id.toString(),
                type: 'ACTION_REQUIRED',
                priority: 'urgent',
                message: 'Gate cleared on ENG-1',
                link: '/projects/p1',
            },
            { now: quietNow, enqueueDelayedJob: async (job) => queued.push(job) }
        );

        expect(result.deliveredInApp).toBe(true);
        expect(result.emailDeferred).toBe(true);
        expect(queued).toHaveLength(1);
        expect(queued[0].delayMs).toBe(9 * 3600 * 1000);

        const doc = await Notification.findById(result.notificationId).lean();
        expect(doc.priority).toBe('urgent');
        expect(doc.deliveredAt).toBeTruthy();

        // 14:00 UTC -> outside quiet hours -> immediate email
        const dayNow = new Date('2026-12-05T14:00:00.000Z');
        expect(isWithinQuietHours(dayNow, 22, 8, 'UTC')).toBe(false);
        const queuedDay = [];
        const dayRes = await dispatchNotification(
            {
                userId: user._id.toString(),
                orgId: org._id.toString(),
                type: 'ACTION_REQUIRED',
                priority: 'urgent',
                message: 'Incident opened',
                link: '/workflows/w1',
            },
            { now: dayNow, enqueueDelayedJob: async (job) => queuedDay.push(job) }
        );
        expect(dayRes.deliveredInApp).toBe(true);
        expect(dayRes.emailDeferred).toBe(false);
        expect(queuedDay).toHaveLength(1);
        expect(queuedDay[0].delayMs).toBe(0);
    });

    test('normal notification batches within batchWindowMinutes and deduplicates idempotently', async () => {
        await NotificationPreference.create({
            userId: user._id,
            orgId: org._id,
            quietHoursStart: 22,
            quietHoursEnd: 8,
            timezone: 'UTC',
            emailEnabled: true,
            batchWindowMinutes: 60,
        });

        const now = new Date('2026-12-05T12:00:00.000Z');
        const jobs = [];
        const seenJobIds = new Set();
        const enqueue = async (job) => {
            if (!seenJobIds.has(job.jobId)) {
                seenJobIds.add(job.jobId);
                jobs.push(job);
            }
        };

        const r1 = await dispatchNotification(
            {
                userId: user._id.toString(),
                orgId: org._id.toString(),
                type: 'INFO',
                priority: 'normal',
                batchKey: 'project:p1',
                batchLabel: 'Website revamp',
                message: 'Task ENG-1 assigned to you',
                link: '/projects/p1',
            },
            { now, enqueueDelayedJob: enqueue }
        );
        const r2 = await dispatchNotification(
            {
                userId: user._id.toString(),
                orgId: org._id.toString(),
                type: 'INFO',
                priority: 'normal',
                batchKey: 'project:p1',
                batchLabel: 'Website revamp',
                message: 'Task ENG-2 commented',
                link: '/projects/p1',
            },
            { now: new Date(now.getTime() + 5 * 60_000), enqueueDelayedJob: enqueue }
        );

        expect(r1.notificationId.toString()).toBe(r2.notificationId.toString());
        expect(jobs).toHaveLength(1);
        expect(jobs[0].delayMs).toBe(60 * 60_000);

        const grouped = await Notification.findById(r1.notificationId).lean();
        expect(grouped.batchCount).toBe(2);
        expect(grouped.message).toContain('2');
        expect(grouped.message).toContain('Website revamp');
    });

    test('low priority notification is stored for digest only and never triggers standalone delivery', async () => {
        const jobs = [];
        const res = await dispatchNotification(
            {
                userId: user._id.toString(),
                orgId: org._id.toString(),
                type: 'INFO',
                priority: 'low',
                message: 'Health score dropped on ENG-3',
                link: '/projects/p1',
            },
            { now: new Date('2026-12-05T12:00:00.000Z'), enqueueDelayedJob: async (j) => jobs.push(j) }
        );

        expect(res.deferredToDigest).toBe(true);
        expect(res.deliveredInApp).toBe(false);
        expect(jobs).toHaveLength(0);

        const doc = await Notification.findById(res.notificationId).lean();
        expect(doc.priority).toBe('low');
        expect(doc.deliveredAt).toBeNull();
    });
});
