process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const AuditLog = require('../src/modules/audit/audit.model');

const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('TaskFlow STEP 8: Workload & Member Capacity API', () => {
    let org;
    let admin;
    let manager;
    let devA;
    let devB;
    let tokenAdmin;
    let tokenManager;
    let project;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        org = await Organization.create({ name: 'Workload Org', nameLower: 'workload org', slug: 'workload-org' });

        admin = await User.create({
            name: 'Admin', email: 'admin@wl.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'ADMIN', capacityHours: 40 }],
        });
        manager = await User.create({
            name: 'Manager', email: 'mgr@wl.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'MANAGER', capacityHours: 40 }],
        });
        devA = await User.create({
            name: 'Dev A', email: 'deva@wl.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'EMPLOYEE', capacityHours: 20 }],
        });
        // devB intentionally omits capacityHours to verify undefined -> 40 fallback
        devB = await User.create({
            name: 'Dev B', email: 'devb@wl.test', password: 'Password123!',
            organizations: [{ orgId: org._id, role: 'EMPLOYEE' }],
        });
        await User.updateOne(
            { _id: devB._id, 'organizations.orgId': org._id },
            { $unset: { 'organizations.$.capacityHours': '' } }
        );

        tokenAdmin = signToken(admin._id);
        tokenManager = signToken(manager._id);

        project = await Project.create({
            orgId: org._id, key: 'WL', name: 'Workload Project', createdBy: admin._id,
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('computes weekly workload percentages, handles undefined capacityHours as 40, and enforces ADMIN-only capacity patch', async () => {
        const weekStart = '2026-12-07T00:00:00.000Z';

        // devA (capacity 20h):
        // - 15h todo due in week (included)
        // - 10h in_progress with no dueDate (included) -> total 25h => 125%, overCapacity: true
        // - 8h done due in week (excluded)
        // - 12h todo due next week (excluded)
        await Task.create([
            {
                orgId: org._id, projectId: project._id, number: 1, title: 'In week todo',
                status: 'todo', assigneeId: devA._id, reporterId: admin._id,
                estimateHours: 15, dueDate: new Date('2026-12-09T12:00:00.000Z'), order: 'a0',
            },
            {
                orgId: org._id, projectId: project._id, number: 2, title: 'Unscheduled active',
                status: 'in_progress', assigneeId: devA._id, reporterId: admin._id,
                estimateHours: 10, dueDate: null, order: 'a1',
            },
            {
                orgId: org._id, projectId: project._id, number: 3, title: 'Completed',
                status: 'done', assigneeId: devA._id, reporterId: admin._id,
                estimateHours: 8, dueDate: new Date('2026-12-08T12:00:00.000Z'), order: 'a2',
            },
            {
                orgId: org._id, projectId: project._id, number: 4, title: 'Next week',
                status: 'todo', assigneeId: devA._id, reporterId: admin._id,
                estimateHours: 12, dueDate: new Date('2026-12-14T00:00:00.000Z'), order: 'a3',
            },
            // devB (undefined capacity -> 40h): 20h due in week => 50%, overCapacity: false
            {
                orgId: org._id, projectId: project._id, number: 5, title: 'DevB task',
                status: 'todo', assigneeId: devB._id, reporterId: admin._id,
                estimateHours: 20, dueDate: new Date('2026-12-10T10:00:00.000Z'), order: 'a4',
            },
        ]);

        const wlRes = await request(app)
            .get(`/api/workload?weekStart=${encodeURIComponent(weekStart)}`)
            .set('Authorization', `Bearer ${tokenManager}`)
            .set('x-org-id', org._id.toString());

        expect(wlRes.status).toBe(200);
        const members = wlRes.body.data.members;
        const rowA = members.find((m) => m.userId === devA._id.toString());
        const rowB = members.find((m) => m.userId === devB._id.toString());

        expect(rowA).toMatchObject({
            capacityHours: 20,
            allocatedHours: 25,
            loadPercent: 125,
            taskCount: 2,
            overCapacity: true,
        });
        expect(rowB).toMatchObject({
            capacityHours: 40,
            allocatedHours: 20,
            loadPercent: 50,
            taskCount: 1,
            overCapacity: false,
        });

        // MANAGER cannot update capacity -> 403
        const mgrPatch = await request(app)
            .patch(`/api/organizations/members/${devA._id}/capacity`)
            .set('Authorization', `Bearer ${tokenManager}`)
            .set('x-org-id', org._id.toString())
            .send({ capacityHours: 30 });
        expect(mgrPatch.status).toBe(403);

        // Unknown field rejected -> 400
        const badPatch = await request(app)
            .patch(`/api/organizations/members/${devA._id}/capacity`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString())
            .send({ capacityHours: 30, extra: true });
        expect(badPatch.status).toBe(400);

        // ADMIN updates devA capacity to 30h -> 25/30 = 83.3%, overCapacity: false
        const adminPatch = await request(app)
            .patch(`/api/organizations/members/${devA._id}/capacity`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString())
            .send({ capacityHours: 30 });
        expect(adminPatch.status).toBe(200);
        expect(adminPatch.body.data.capacityHours).toBe(30);

        const audit = await AuditLog.findOne({
            orgId: org._id,
            action: 'MEMBER_CAPACITY_UPDATED',
            entityId: devA._id,
        }).lean();
        expect(audit).toBeTruthy();

        const wlRes2 = await request(app)
            .get(`/api/workload?weekStart=${encodeURIComponent(weekStart)}`)
            .set('Authorization', `Bearer ${tokenAdmin}`)
            .set('x-org-id', org._id.toString());
        const rowA2 = wlRes2.body.data.members.find((m) => m.userId === devA._id.toString());
        expect(rowA2.capacityHours).toBe(30);
        expect(rowA2.overCapacity).toBe(false);
        expect(rowA2.loadPercent).toBeCloseTo(83.3, 1);
    });
});
