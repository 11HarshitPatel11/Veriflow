const path = require('path');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/modules/auth/user.model');
const AuditLog = require('../src/modules/audit/audit.model');
const socketModule = require('../src/socket');
const { Project } = require(path.join(__dirname, '../dist/modules/project/project.model'));
const { Task } = require(path.join(__dirname, '../dist/modules/task/task.model'));
const { connectDB, clearDB, closeDB, setupTestContext, createUser } = require('./helpers');

describe('Organization Member Removal (DELETE /api/orgs/:orgId/members/:userId)', () => {
    beforeAll(async () => {
        await connectDB();
    });

    afterAll(async () => {
        await closeDB();
    });

    beforeEach(async () => {
        jest.restoreAllMocks();
        await clearDB();
    });

    it('ADMIN removes member: 200, membership removed, user doc kept, socket evicted, open tasks unassigned, audit written', async () => {
        const ctx = await setupTestContext('rem1');
        const evictSpy = jest.spyOn(socketModule, 'evictUserFromOrg').mockResolvedValue(undefined);

        const project = await Project.create({
            orgId: ctx.org._id,
            name: 'Core Platform',
            key: 'CP',
            createdBy: ctx.admin._id
        });
        const openTask = await Task.create({
            orgId: ctx.org._id,
            projectId: project._id,
            number: 1,
            taskKey: 'CP-1',
            title: 'Open Task',
            status: 'in_progress',
            order: 'a0',
            assigneeId: ctx.user._id,
            reporterId: ctx.admin._id
        });
        const doneTask = await Task.create({
            orgId: ctx.org._id,
            projectId: project._id,
            number: 2,
            taskKey: 'CP-2',
            title: 'Done Task',
            status: 'done',
            order: 'a1',
            assigneeId: ctx.user._id,
            reporterId: ctx.admin._id
        });

        const res = await request(app)
            .delete(`/api/orgs/${ctx.org._id}/members/${ctx.user._id}`)
            .set('Authorization', `Bearer ${ctx.adminToken}`)
            .set('x-org-id', ctx.org._id.toString());

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);

        const updatedMember = await User.findById(ctx.user._id).lean();
        expect(updatedMember).not.toBeNull();
        expect(updatedMember.organizations).toHaveLength(0);

        expect(evictSpy).toHaveBeenCalledWith(ctx.user._id.toString(), ctx.org._id.toString());

        const refreshedOpen = await Task.findById(openTask._id).lean();
        const refreshedDone = await Task.findById(doneTask._id).lean();
        expect(refreshedOpen.assigneeId).toBeNull();
        expect(refreshedDone.assigneeId.toString()).toBe(ctx.user._id.toString());

        const audit = await AuditLog.findOne({
            orgId: ctx.org._id,
            action: 'MEMBER_REMOVED',
            entityId: ctx.user._id
        }).lean();
        expect(audit).not.toBeNull();
        expect(audit.actorId.toString()).toBe(ctx.admin._id.toString());
        expect(audit.details.email).toBe(ctx.user.email);
    });

    it('rejects non-ADMIN with 403', async () => {
        const ctx = await setupTestContext('rem2');

        const res = await request(app)
            .delete(`/api/orgs/${ctx.org._id}/members/${ctx.admin._id}`)
            .set('Authorization', `Bearer ${ctx.userToken}`)
            .set('x-org-id', ctx.org._id.toString());

        expect(res.status).toBe(403);
    });

    it('rejects removing yourself (400) and removing last ADMIN (400)', async () => {
        const ctx = await setupTestContext('rem3');

        // Self-removal guard
        const selfRes = await request(app)
            .delete(`/api/orgs/${ctx.org._id}/members/${ctx.admin._id}`)
            .set('Authorization', `Bearer ${ctx.adminToken}`)
            .set('x-org-id', ctx.org._id.toString());
        expect(selfRes.status).toBe(400);

        // Second admin tries to remove first admin, then remains as only admin; test last-admin guard via second admin
        const secondAdmin = await createUser({
            name: 'Second Admin',
            email: 'admin2-rem@test.com',
            orgId: ctx.org._id,
            role: 'ADMIN'
        });

        // Remove secondAdmin -> succeeds (first admin still remains)
        const okRes = await request(app)
            .delete(`/api/orgs/${ctx.org._id}/members/${secondAdmin._id}`)
            .set('Authorization', `Bearer ${ctx.adminToken}`)
            .set('x-org-id', ctx.org._id.toString());
        expect(okRes.status).toBe(200);

        // Now remove ctx.admin as ctx.admin -> blocked with 400
        const lastAdminRes = await request(app)
            .delete(`/api/orgs/${ctx.org._id}/members/${ctx.admin._id}`)
            .set('Authorization', `Bearer ${ctx.adminToken}`)
            .set('x-org-id', ctx.org._id.toString());
        expect(lastAdminRes.status).toBe(400);
    });

    it('returns 404 when target userId belongs to a different organization', async () => {
        const ctxA = await setupTestContext('remA');
        const ctxB = await setupTestContext('remB');

        const res = await request(app)
            .delete(`/api/orgs/${ctxA.org._id}/members/${ctxB.user._id}`)
            .set('Authorization', `Bearer ${ctxA.adminToken}`)
            .set('x-org-id', ctxA.org._id.toString());

        expect(res.status).toBe(404);
    });
});
