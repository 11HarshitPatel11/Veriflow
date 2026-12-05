const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Workflow = require('../src/modules/workflow/workflow.model');
const Comment = require('../src/modules/comment/comment.model');
const Event = require('../src/modules/calendar/event.model');
const Announcement = require('../src/modules/communication/announcements/announcement.model');
const Notification = require('../src/modules/notification/notification.model');

const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');
const { NotificationPreference } = require('../dist/modules/notification/notificationPreference.model');
const { processNightlyHealthScores } = require('../dist/modules/task/healthScore.service');
const { DigestLog } = require('../dist/modules/notification/digest.service');

async function seedDatabase({ reset = false, quiet = false } = {}) {
    const startMs = Date.now();
    const log = (msg) => {
        if (!quiet) console.log(msg);
    };

    if (reset) {
        await Promise.all([
            Organization.deleteMany({}),
            User.deleteMany({}),
            Project.deleteMany({}),
            Task.deleteMany({}),
            Workflow.deleteMany({}),
            Comment.deleteMany({}),
            Event.deleteMany({}),
            Announcement.deleteMany({}),
            Notification.deleteMany({}),
            NotificationPreference.deleteMany({}),
            DigestLog.deleteMany({}),
        ]);
        log('[Seed] Cleared existing database collections (--reset).');
    } else {
        const existingOrg = await Organization.findOne({ slug: 'acme-corp' }).lean();
        if (existingOrg) {
            const elapsedMs = Date.now() - startMs;
            log(`[Seed] Acme Corp already exists. Skipping (use --reset to rebuild). (${elapsedMs}ms)`);
            return { skipped: true, elapsedMs };
        }
    }

    const org = await Organization.create({
        name: 'Acme Corp',
        nameLower: 'acme corp',
        slug: 'acme-corp',
    });

    const passwordHash = await bcrypt.hash('password123', 10);
    const verifiedAt = new Date();

    const userSpecs = [
        { name: 'Alice Admin', email: 'admin@acme.com', role: 'ADMIN' },
        { name: 'Marcus Manager', email: 'manager@acme.com', role: 'MANAGER' },
        { name: 'Fiona Finance', email: 'finance@acme.com', role: 'FINANCE' },
        { name: 'Evan Employee', email: 'employee@acme.com', role: 'EMPLOYEE' },
        { name: 'Hannah HR', email: 'hr@acme.com', role: 'HR' },
    ];

    const users = await User.insertMany(
        userSpecs.map((u) => ({
            name: u.name,
            email: u.email,
            password: passwordHash,
            emailVerifiedAt: verifiedAt,
            organizations: [{ orgId: org._id, role: u.role, capacityHours: 40 }],
        }))
    );

    const [admin, manager, finance, employee, hr] = users;

    await NotificationPreference.insertMany(
        users.map((u) => ({
            userId: u._id,
            orgId: org._id,
            quietHoursStart: 22,
            quietHoursEnd: 8,
            timezone: 'UTC',
            emailEnabled: true,
            batchWindowMinutes: 60,
        }))
    );

    const [projAC, projDEV] = await Project.insertMany([
        {
            orgId: org._id,
            key: 'AC',
            name: 'Acme Core',
            description: 'Customer-facing checkout and governance workflows',
            status: 'active',
            leadId: admin._id,
            taskCounter: 12,
            createdBy: admin._id,
        },
        {
            orgId: org._id,
            key: 'DEV',
            name: 'Developer Platform',
            description: 'Internal APIs, queues, and observability',
            status: 'active',
            leadId: manager._id,
            taskCounter: 8,
            createdBy: manager._id,
        },
    ]);

    const wfSubmitted = await Workflow.create({
        orgId: org._id,
        title: 'Production Deploy Gate — AC-8',
        description: 'Security and release signoff before shipping checkout v2',
        type: 'APPROVAL',
        status: 'SUBMITTED',
        createdBy: employee._id,
        approvalSteps: [{ level: 1, role: 'ADMIN', status: 'PENDING' }],
        history: [{ action: 'SUBMITTED', actorId: employee._id, comment: 'Ready for release review' }],
    });

    const wfApproved = await Workflow.create({
        orgId: org._id,
        title: 'Q4 Cloud Infrastructure Budget',
        description: 'Annual Redis and MongoDB Atlas capacity expansion',
        type: 'APPROVAL',
        status: 'APPROVED',
        createdBy: manager._id,
        approvalSteps: [
            {
                level: 1,
                role: 'FINANCE',
                status: 'APPROVED',
                approvedBy: finance._id,
                approvedAt: new Date(Date.now() - 86_400_000),
            },
        ],
        history: [
            { action: 'SUBMITTED', actorId: manager._id },
            { action: 'APPROVED', actorId: finance._id, comment: 'Within Q4 budget' },
        ],
    });

    const now = Date.now();
    const day = 86_400_000;

    const acSpecs = [
        { number: 1, title: 'Audit tenant middleware coverage', status: 'done', priority: 'high', assigneeId: admin._id, estimateHours: 4, completedAt: new Date(now - 2 * day) },
        { number: 2, title: 'Configure CSP and HSTS headers', status: 'done', priority: 'medium', assigneeId: manager._id, estimateHours: 3, completedAt: new Date(now - 1 * day) },
        { number: 3, title: 'Refresh token rotation test suite', status: 'done', priority: 'high', assigneeId: employee._id, estimateHours: 5, completedAt: new Date(now - 3 * day) },
        { number: 4, title: 'Standardize dark surface tokens', status: 'in_progress', priority: 'medium', assigneeId: employee._id, estimateHours: 6, labels: ['ui', 'tokens'] },
        { number: 5, title: 'Finalize Stripe webhook idempotency', status: 'in_progress', priority: 'urgent', assigneeId: manager._id, estimateHours: 8, dueDate: new Date(now - 2 * day), labels: ['payments'] },
        { number: 6, title: 'Draft SOC2 access review checklist', status: 'todo', priority: 'low', assigneeId: hr._id, estimateHours: 3, labels: ['compliance'] },
        { number: 7, title: 'Add keyboard focus ring to modals', status: 'todo', priority: 'medium', assigneeId: employee._id, estimateHours: 2, labels: ['a11y'] },
        {
            number: 8,
            title: 'Ship checkout v2 to production',
            status: 'in_review',
            priority: 'urgent',
            assigneeId: admin._id,
            estimateHours: 6,
            dueDate: new Date(now + 2 * day),
            labels: ['release', 'gate'],
            gate: { workflowId: wfSubmitted._id, requiredStatus: 'APPROVED', openedAt: new Date(now - day) },
        },
        { number: 9, title: 'Publish employee onboarding handbook', status: 'in_progress', priority: 'low', assigneeId: null, estimateHours: 0, dueDate: new Date(now - day), labels: ['hr'] },
        { number: 10, title: 'Archive legacy v1 webhook endpoints', status: 'backlog', priority: 'none', assigneeId: null, estimateHours: 0 },
        { number: 11, title: 'Quarterly role matrix export CSV', status: 'backlog', priority: 'low', assigneeId: finance._id, estimateHours: 4 },
        { number: 12, title: 'Deprecate unused XML parser', status: 'canceled', priority: 'none', assigneeId: null, estimateHours: 0 },
    ];

    const devSpecs = [
        { number: 1, title: 'Redis rate-limiter fail-closed probe', status: 'done', priority: 'urgent', assigneeId: admin._id, estimateHours: 4, completedAt: new Date(now - 2 * day) },
        { number: 2, title: 'BullMQ dead-letter token redaction', status: 'in_progress', priority: 'high', assigneeId: employee._id, estimateHours: 5, labels: ['security'] },
        { number: 3, title: 'Migrate notification index to compound key', status: 'done', priority: 'medium', assigneeId: manager._id, estimateHours: 3, completedAt: new Date(now - day) },
        { number: 4, title: 'Enable nightly health score worker', status: 'todo', priority: 'high', assigneeId: employee._id, estimateHours: 4, labels: ['worker'] },
        { number: 5, title: 'Optimize blocker graph DFS memoization', status: 'in_review', priority: 'medium', assigneeId: manager._id, estimateHours: 4 },
        { number: 6, title: 'Add Prometheus metrics endpoint', status: 'backlog', priority: 'low', assigneeId: null, estimateHours: 0 },
        { number: 7, title: 'Document Socket.IO room authorization', status: 'todo', priority: 'low', assigneeId: admin._id, estimateHours: 2 },
        { number: 8, title: 'Upgrade Mongoose connection pool limits', status: 'backlog', priority: 'medium', assigneeId: null, estimateHours: 0 },
    ];

    const acTasks = await Task.insertMany(
        acSpecs.map((t, idx) => ({
            orgId: org._id,
            projectId: projAC._id,
            reporterId: admin._id,
            order: `a${String(idx).padStart(2, '0')}`,
            labels: t.labels || [],
            ...t,
        }))
    );

    const devTasks = await Task.insertMany(
        devSpecs.map((t, idx) => ({
            orgId: org._id,
            projectId: projDEV._id,
            reporterId: manager._id,
            order: `a${String(idx).padStart(2, '0')}`,
            labels: t.labels || [],
            ...t,
        }))
    );

    // 3 inter-task blockers: AC-8 <- AC-5, AC-9 <- AC-6, DEV-4 <- DEV-2
    await Promise.all([
        Task.updateOne({ _id: acTasks[7]._id }, { $set: { blockedBy: [acTasks[4]._id] } }),
        Task.updateOne({ _id: acTasks[8]._id }, { $set: { blockedBy: [acTasks[5]._id] } }),
        Task.updateOne({ _id: devTasks[3]._id }, { $set: { blockedBy: [devTasks[1]._id] } }),
    ]);

    // 3 pinned decisions
    await Comment.insertMany([
        {
            entityType: 'TASK',
            taskId: acTasks[3]._id,
            orgId: org._id,
            authorId: admin._id,
            message: 'Use CSS custom properties in tokens.css for all dark/light surfaces',
            isDecision: true,
        },
        {
            entityType: 'TASK',
            taskId: devTasks[2]._id,
            orgId: org._id,
            authorId: manager._id,
            message: 'Batch normal notifications per project/entity over 60m BullMQ windows',
            isDecision: true,
        },
        {
            entityType: 'WORKFLOW',
            workflowId: wfApproved._id,
            orgId: org._id,
            authorId: finance._id,
            message: 'Approved Q4 Redis + Atlas upgrade with mandatory fail-closed rate limiting',
            isDecision: true,
        },
    ]);

    // 2 calendar events
    await Event.insertMany([
        {
            orgId: org._id,
            title: 'Checkout v2 Go/No-Go Review',
            description: 'Review AC-8 approval gate and blocker status',
            type: 'Meeting',
            startTime: new Date(now + day),
            endTime: new Date(now + day + 3600_000),
            createdBy: admin._id,
            attendees: [{ user: admin._id, status: 'accepted' }, { user: manager._id, status: 'accepted' }],
        },
        {
            orgId: org._id,
            title: 'SOC2 Quarterly Access Audit',
            description: 'Verify RBAC roles and audit log immutability',
            type: 'Deadline',
            startTime: new Date(now + 3 * day),
            endTime: new Date(now + 3 * day + 3600_000),
            createdBy: hr._id,
        },
    ]);

    // 2 announcements
    await Announcement.insertMany([
        {
            orgId: org._id,
            title: 'Approval Gates & Smart Notifications Live',
            content: 'Tasks in In Review can now be gated on APPROVAL workflows, and nightly digests run at 07:00 local time.',
            priority: 'important',
            createdBy: admin._id,
            isPinned: true,
        },
        {
            orgId: org._id,
            title: 'Q4 Security & Hygiene Checklist',
            content: 'Please ensure all active tasks have an assignee and hour estimate before Friday.',
            priority: 'normal',
            createdBy: hr._id,
        },
    ]);

    await processNightlyHealthScores(now);

    const elapsedMs = Date.now() - startMs;
    log(
        `[Seed] Seeded Acme Corp: 5 users, 2 projects (AC, DEV), 20 tasks, 3 blockers, 2 workflows, 1 gate (AC-8), 3 decisions, 2 events, 2 announcements in ${elapsedMs}ms`
    );
    return { skipped: false, elapsedMs, orgId: org._id.toString() };
}

if (require.main === module) {
    const reset = process.argv.includes('--reset');
    mongoose
        .connect(process.env.MONGO_URI)
        .then(async () => {
            await seedDatabase({ reset });
            await mongoose.disconnect();
            process.exit(0);
        })
        .catch((err) => {
            console.error('[Seed] Failed:', err);
            process.exit(1);
        });
}

module.exports = { seedDatabase };
