process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const AuditLog = require('../src/modules/audit/audit.model');
const Notification = require('../src/modules/notification/notification.model');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('TaskFlow STEP 6: Audit Logs & Notifications Coverage', () => {
    let org;
    let admin;
    let dev;
    let tokenAdmin;
    let tokenDev;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        org = await Organization.create({ name: 'Audit Org', nameLower: 'audit org', slug: 'audit-org' });
        admin = await User.create({
            name: 'Admin', email: 'admin@audit.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'ADMIN' }],
        });
        dev = await User.create({
            name: 'Dev', email: 'dev@audit.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'EMPLOYEE' }],
        });
        tokenAdmin = signToken(admin._id);
        tokenDev = signToken(dev._id);
    });

    afterAll(async () => {
        await closeDB();
    });

    test('records sanitized audit logs for every Project & Task mutation and notifies on assignment', async () => {
        const pRes = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString())
            .send({ key: 'AUD', name: 'Audit Project' });
        const projectId = pRes.body.data.project._id;

        await request(app)
            .patch(`/api/projects/${projectId}`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString())
            .send({ name: 'Audit Project v2' });

        const secretLongDesc = 'SECRET_PAYLOAD_' + 'x'.repeat(300);

        // Self-assign should NOT notify admin
        const selfTaskRes = await request(app)
            .post(`/api/projects/${projectId}/tasks`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString())
            .send({
                title: 'Self Task',
                description: secretLongDesc,
                assigneeId: admin._id.toString(),
                status: 'todo',
            });
        expect(selfTaskRes.status).toBe(201);
        expect(await Notification.countDocuments({ userId: admin._id, orgId: org._id })).toBe(0);

        // Assign to dev -> notifies dev
        const t1 = selfTaskRes.body.data.task;
        const assignRes = await request(app)
            .patch(`/api/tasks/${t1._id}`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString())
            .send({ assigneeId: dev._id.toString(), description: secretLongDesc + '_updated' });
        expect(assignRes.status).toBe(200);

        const devNotifs = await Notification.find({ userId: dev._id, orgId: org._id }).lean();
        expect(devNotifs).toHaveLength(1);
        expect(devNotifs[0].message).toContain('AUD-1');

        // Move task
        await request(app)
            .patch(`/api/tasks/${t1._id}/move`)
            .set('Authorization', `Bearer ${tokenDev}`)
            .set('x-org-id', org._id.toString())
            .send({ toStatus: 'in_progress', expectedVersion: assignRes.body.data.task.version });

        // Create t2 and add/remove blocker
        const t2Res = await request(app)
            .post(`/api/projects/${projectId}/tasks`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString())
            .send({ title: 'Blocked Task', status: 'todo' });
        const t2 = t2Res.body.data.task;

        await request(app)
            .post(`/api/tasks/${t2._id}/blockers`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString())
            .send({ blockerId: t1._id });

        await request(app)
            .delete(`/api/tasks/${t2._id}/blockers/${t1._id}`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString());

        await request(app)
            .delete(`/api/tasks/${t2._id}`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString());

        await request(app)
            .post(`/api/projects/${projectId}/archive`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString());

        const logs = await AuditLog.find({ orgId: org._id }).sort({ createdAt: 1 }).lean();
        const actions = logs.map((l) => l.action);
        expect(actions).toEqual(
            expect.arrayContaining([
                'PROJECT_CREATED',
                'PROJECT_UPDATED',
                'TASK_CREATED',
                'TASK_UPDATED',
                'TASK_MOVED',
                'TASK_BLOCKER_ADDED',
                'TASK_BLOCKER_REMOVED',
                'TASK_ARCHIVED',
                'PROJECT_ARCHIVED',
            ])
        );

        // Ensure no full task description leaked into any audit log
        for (const log of logs) {
            expect(JSON.stringify(log.details || {})).not.toContain('SECRET_PAYLOAD_');
        }
    });
});
