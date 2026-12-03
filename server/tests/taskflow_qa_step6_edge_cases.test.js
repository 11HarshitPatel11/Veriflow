process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Notification = require('../src/modules/notification/notification.model');
const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');
const { addBlocker, getProjectBlockerGraph } = require('../dist/modules/task/task.service');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('QA STEP 6: TaskFlow Edge Cases', () => {
    let orgA;
    let orgB;
    let adminA;
    let devA;
    let adminB;
    let tokenAdminA;
    let tokenDevA;
    let projA;
    let projB;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        orgA = await Organization.create({ name: 'Edge Org A', nameLower: 'edge org a', slug: 'edge-org-a' });
        orgB = await Organization.create({ name: 'Edge Org B', nameLower: 'edge org b', slug: 'edge-org-b' });

        adminA = await User.create({
            name: 'Admin A', email: 'admina@edge.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'ADMIN', capacityHours: 40 }],
        });
        devA = await User.create({
            name: 'Dev A', email: 'deva@edge.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'EMPLOYEE', capacityHours: 40 }],
        });
        adminB = await User.create({
            name: 'Admin B', email: 'adminb@edge.test', password: 'Password123!',
            organizations: [{ orgId: orgB._id, role: 'ADMIN', capacityHours: 40 }],
        });

        tokenAdminA = signToken(adminA._id);
        tokenDevA = signToken(devA._id);

        projA = await Project.create({ orgId: orgA._id, key: 'EDG', name: 'Edge A', createdBy: adminA._id });
        projB = await Project.create({ orgId: orgB._id, key: 'EGB', name: 'Edge B', createdBy: adminB._id });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('archiving or canceling a blocker unblocks dependent and notifies assignee', async () => {
        const b1 = await Task.create({
            orgId: orgA._id, projectId: projA._id, number: 1, title: 'Blocker archive',
            status: 'todo', reporterId: adminA._id, order: 'a0',
        });
        const b2 = await Task.create({
            orgId: orgA._id, projectId: projA._id, number: 2, title: 'Blocker cancel',
            status: 'todo', reporterId: adminA._id, order: 'a1',
        });
        const dep = await Task.create({
            orgId: orgA._id, projectId: projA._id, number: 3, title: 'Dependent',
            status: 'todo', assigneeId: devA._id, reporterId: adminA._id, order: 'a2',
            blockedBy: [b1._id, b2._id],
        });

        // Cancel b2 -> still blocked by b1
        await request(app)
            .patch(`/api/tasks/${b2._id}/move`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ toStatus: 'canceled', expectedVersion: 1 });

        let getDep = await request(app)
            .get(`/api/tasks/${dep._id}`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString());
        expect(getDep.body.data.task.isBlocked).toBe(true);

        // Archive b1 -> dep becomes unblocked AND devA is notified
        const archRes = await request(app)
            .delete(`/api/tasks/${b1._id}`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString());
        expect(archRes.status).toBe(200);

        getDep = await request(app)
            .get(`/api/tasks/${dep._id}`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString());
        expect(getDep.body.data.task.isBlocked).toBe(false);

        const notifs = await Notification.find({ userId: devA._id, orgId: orgA._id }).lean();
        expect(notifs.some((n) => n.message.includes('EDG-3 is unblocked'))).toBe(true);
    });

    test('moving a blocked task to in_progress/done succeeds with warning; reopening done->in_progress clears completedAt', async () => {
        const blocker = await Task.create({
            orgId: orgA._id, projectId: projA._id, number: 10, title: 'Open Blocker',
            status: 'todo', reporterId: adminA._id, order: 'a0',
        });
        const blocked = await Task.create({
            orgId: orgA._id, projectId: projA._id, number: 11, title: 'Blocked Card',
            status: 'todo', reporterId: adminA._id, order: 'a1', blockedBy: [blocker._id],
        });

        // Move blocked task to in_progress -> 200 with warnings
        const move1 = await request(app)
            .patch(`/api/tasks/${blocked._id}/move`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ toStatus: 'in_progress', expectedVersion: 1 });
        expect(move1.status).toBe(200);
        expect(Array.isArray(move1.body.data.warnings)).toBe(true);
        expect(move1.body.data.warnings[0]).toMatch(/blocked/i);

        // Move in_progress -> in_review -> done -> reopen to in_progress
        const move2 = await request(app)
            .patch(`/api/tasks/${blocked._id}/move`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ toStatus: 'in_review', expectedVersion: 2 });
        expect(move2.status).toBe(200);

        const move3 = await request(app)
            .patch(`/api/tasks/${blocked._id}/move`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ toStatus: 'done', expectedVersion: 3 });
        expect(move3.status).toBe(200);
        expect(move3.body.data.task.completedAt).toBeTruthy();

        const reopen = await request(app)
            .patch(`/api/tasks/${blocked._id}/move`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ toStatus: 'in_progress', expectedVersion: 4 });
        expect(reopen.status).toBe(200);
        expect(reopen.body.data.task.completedAt).toBeNull();
    });

    test('archived tasks excluded from lists, graph, and workload; assignee leaving org unassigns open tasks', async () => {
        const tOpen = await Task.create({
            orgId: orgA._id, projectId: projA._id, number: 20, title: 'Open Assigned',
            status: 'in_progress', assigneeId: devA._id, reporterId: adminA._id,
            estimateHours: 10, order: 'a0',
        });
        const tArchived = await Task.create({
            orgId: orgA._id, projectId: projA._id, number: 21, title: 'Archived Task',
            status: 'in_progress', assigneeId: devA._id, reporterId: adminA._id,
            estimateHours: 15, archivedAt: new Date(), order: 'a1',
        });

        const listRes = await request(app)
            .get(`/api/projects/${projA._id}/tasks`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString());
        expect(listRes.body.data.tasks.map((t) => t._id)).toEqual([tOpen._id.toString()]);

        const graph = await getProjectBlockerGraph(projA._id.toString(), orgA._id.toString());
        expect(graph.nodes.map((n) => n.id)).toEqual([tOpen._id.toString()]);

        const wlRes = await request(app)
            .get('/api/workload')
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString());
        const devRow = wlRes.body.data.members.find((m) => m.userId === devA._id.toString());
        expect(devRow.allocatedHours).toBe(10); // excludes tArchived (15h)

        // devA leaves orgA -> open tasks unassigned
        const leaveRes = await request(app)
            .post(`/api/organizations/${orgA._id}/leave`)
            .set('Authorization', `Bearer ${tokenDevA}`);
        expect(leaveRes.status).toBe(200);

        const refreshed = await Task.findById(tOpen._id).lean();
        expect(refreshed.assigneeId).toBeNull();
        expect(tArchived._id).toBeTruthy();
    });

    test('blockedBy max 20 enforced and text search respects orgId', async () => {
        const target = await Task.create({
            orgId: orgA._id, projectId: projA._id, number: 100, title: 'Target Task',
            reporterId: adminA._id, order: 'a0',
        });
        const blockers = [];
        for (let i = 1; i <= 21; i++) {
            blockers.push(
                await Task.create({
                    orgId: orgA._id, projectId: projA._id, number: 100 + i, title: `UniqueKeywordAlpha ${i}`,
                    reporterId: adminA._id, order: `b${String(i).padStart(2, '0')}`,
                })
            );
        }

        for (let i = 0; i < 20; i++) {
            await addBlocker({
                taskId: target._id.toString(), blockerId: blockers[i]._id.toString(),
                orgId: orgA._id.toString(), actorId: adminA._id.toString(),
            });
        }

        await expect(
            addBlocker({
                taskId: target._id.toString(), blockerId: blockers[20]._id.toString(),
                orgId: orgA._id.toString(), actorId: adminA._id.toString(),
            })
        ).rejects.toMatchObject({ statusCode: 400 });

        // Foreign org task with same keyword
        await Task.create({
            orgId: orgB._id, projectId: projB._id, number: 1, title: 'UniqueKeywordAlpha Foreign',
            reporterId: adminB._id, order: 'a0',
        });

        const searchRes = await request(app)
            .get(`/api/projects/${projA._id}/tasks?q=UniqueKeywordAlpha`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString());
        expect(searchRes.status).toBe(200);
        expect(searchRes.body.data.tasks.every((t) => t.orgId === orgA._id.toString())).toBe(true);
        expect(searchRes.body.data.tasks).toHaveLength(21);
    });
});
