process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const http = require('http');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { io: Client } = require('socket.io-client');
const app = require('../src/app');
const { initSocket, getIo } = require('../src/socket');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Workflow = require('../src/modules/workflow/workflow.model');
const AuditLog = require('../src/modules/audit/audit.model');
const Notification = require('../src/modules/notification/notification.model');
const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('USP STEP 2: Gate Lifecycle APIs & Workflow Resolution', () => {
    let server;
    let baseUrl;
    let orgA;
    let orgB;
    let adminA;
    let devA;
    let adminB;
    let tokenAdminA;
    let tokenDevA;
    let projectA;

    beforeAll(async () => {
        await connectDB();
        server = http.createServer(app);
        initSocket(server);
        await new Promise((r) => server.listen(0, r));
        baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    beforeEach(async () => {
        await clearDB();
        orgA = await Organization.create({ name: 'Gate Org A', nameLower: 'gate org a', slug: 'gate-org-a' });
        orgB = await Organization.create({ name: 'Gate Org B', nameLower: 'gate org b', slug: 'gate-org-b' });

        adminA = await User.create({
            name: 'Admin A', email: 'admina@gatelife.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'ADMIN' }],
        });
        devA = await User.create({
            name: 'Dev A', email: 'deva@gatelife.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'EMPLOYEE' }],
        });
        adminB = await User.create({
            name: 'Admin B', email: 'adminb@gatelife.test', password: 'Password123!',
            organizations: [{ orgId: orgB._id, role: 'ADMIN' }],
        });

        tokenAdminA = signToken(adminA._id);
        tokenDevA = signToken(devA._id);
        projectA = await Project.create({ orgId: orgA._id, key: 'TF', name: 'TaskFlow', createdBy: adminA._id });
    });

    afterAll(async () => {
        try { getIo().close(); } catch { /* ignore */ }
        await new Promise((r) => server.close(r));
        await closeDB();
    });

    test('POST/DELETE /api/tasks/:id/gate validations, audit, and workflow APPROVED/REJECTED resolution + socket + notification', async () => {
        const task = await Task.create({
            orgId: orgA._id, projectId: projectA._id, number: 150, title: 'Prod release',
            status: 'todo', assigneeId: devA._id, reporterId: adminA._id, order: 'a0',
        });

        const wfSubmitted = await Workflow.create({
            orgId: orgA._id, type: 'APPROVAL', title: 'Security Sign-off', description: 'Check',
            status: 'SUBMITTED', createdBy: adminA._id,
            approvalSteps: [{ level: 1, role: 'MANAGER', status: 'PENDING' }],
        });
        const wfIncident = await Workflow.create({
            orgId: orgA._id, type: 'INCIDENT', title: 'Outage', description: '500s',
            status: 'OPEN', createdBy: adminA._id,
        });
        const wfForeign = await Workflow.create({
            orgId: orgB._id, type: 'APPROVAL', title: 'Foreign', description: 'x',
            status: 'SUBMITTED', createdBy: adminB._id,
            approvalSteps: [{ level: 1, role: 'ADMIN', status: 'PENDING' }],
        });

        // EMPLOYEE cannot add gate -> 403
        const empGate = await request(app)
            .post(`/api/tasks/${task._id}/gate`)
            .set('Authorization', `Bearer ${tokenDevA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ workflowId: wfSubmitted._id.toString() });
        expect(empGate.status).toBe(403);

        // Task not in in_review -> 400
        const badStatusGate = await request(app)
            .post(`/api/tasks/${task._id}/gate`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ workflowId: wfSubmitted._id.toString() });
        expect(badStatusGate.status).toBe(400);

        // Move task todo -> in_progress -> in_review
        await request(app).patch(`/api/tasks/${task._id}/move`)
            .set('Authorization', `Bearer ${tokenAdminA}`).set('x-org-id', orgA._id.toString())
            .send({ toStatus: 'in_progress', expectedVersion: 1 });
        await request(app).patch(`/api/tasks/${task._id}/move`)
            .set('Authorization', `Bearer ${tokenAdminA}`).set('x-org-id', orgA._id.toString())
            .send({ toStatus: 'in_review', expectedVersion: 2 });

        // Wrong org workflow -> 404
        const foreignGate = await request(app)
            .post(`/api/tasks/${task._id}/gate`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ workflowId: wfForeign._id.toString() });
        expect(foreignGate.status).toBe(404);

        // Non-APPROVAL workflow -> 400
        const incGate = await request(app)
            .post(`/api/tasks/${task._id}/gate`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ workflowId: wfIncident._id.toString() });
        expect(incGate.status).toBe(400);

        // Connect socket to project_<id>
        const clientA = new Client(baseUrl, { auth: { token: tokenDevA }, transports: ['websocket'] });
        await new Promise((r) => clientA.on('connect', r));
        await new Promise((r) => clientA.emit('join_project', { projectId: projectA._id.toString() }, r));
        const socketEvents = [];
        clientA.on('task_updated', (p) => socketEvents.push(p));

        // Add gate -> 200
        const addRes = await request(app)
            .post(`/api/tasks/${task._id}/gate`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ workflowId: wfSubmitted._id.toString() });
        expect(addRes.status).toBe(200);
        expect(addRes.body.data.task.isGated).toBe(true);

        // Duplicate gate -> 409
        const dupGate = await request(app)
            .post(`/api/tasks/${task._id}/gate`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ workflowId: wfSubmitted._id.toString() });
        expect(dupGate.status).toBe(409);

        // Delete gate -> 200 & audit
        const delGate = await request(app)
            .delete(`/api/tasks/${task._id}/gate`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString());
        expect(delGate.status).toBe(200);
        expect(delGate.body.data.task.isGated).toBe(false);

        // Re-add gate and approve workflow -> clears gate, emits task_updated, notifies devA
        await request(app)
            .post(`/api/tasks/${task._id}/gate`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ workflowId: wfSubmitted._id.toString() });

        const approveRes = await request(app)
            .post(`/api/workflows/${wfSubmitted._id}/approve`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ level: 1, action: 'APPROVE', comment: 'LGTM' });
        expect(approveRes.status).toBe(200);

        await new Promise((r) => setTimeout(r, 150));

        const refreshed = await Task.findById(task._id).lean();
        expect(refreshed.gate.resolvedAt).toBeTruthy();
        expect(refreshed.gate.resolutionReason).toBe('APPROVED');

        // Delete gate on APPROVED workflow -> 409
        const delApprovedGate = await request(app)
            .delete(`/api/tasks/${task._id}/gate`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString());
        expect(delApprovedGate.status).toBe(409);

        const notifs = await Notification.find({ userId: devA._id, orgId: orgA._id }).lean();
        expect(notifs.some((n) => n.message.includes('Gate cleared: TF-150 is ready to move to Done'))).toBe(true);
        expect(socketEvents.some((e) => e.taskId === task._id.toString())).toBe(true);

        // Audits GATE_ADDED & GATE_REMOVED exist
        const logs = await AuditLog.find({ orgId: orgA._id, entityId: task._id }).lean();
        expect(logs.map((l) => l.action)).toEqual(expect.arrayContaining(['GATE_ADDED', 'GATE_REMOVED']));

        // Rejected workflow clears gate on a second task
        const wfReject = await Workflow.create({
            orgId: orgA._id, type: 'APPROVAL', title: 'QA Gate', description: 'Check',
            status: 'SUBMITTED', createdBy: adminA._id,
            approvalSteps: [{ level: 1, role: 'MANAGER', status: 'PENDING' }],
        });
        const task2 = await Task.create({
            orgId: orgA._id, projectId: projectA._id, number: 151, title: 'Rejected flow task',
            status: 'in_review', assigneeId: devA._id, reporterId: adminA._id, order: 'a1',
        });
        await request(app)
            .post(`/api/tasks/${task2._id}/gate`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ workflowId: wfReject._id.toString() });

        await request(app)
            .post(`/api/workflows/${wfReject._id}/approve`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ level: 1, action: 'REJECT', comment: 'Not needed' });

        const refreshed2 = await Task.findById(task2._id).lean();
        expect(refreshed2.gate.resolvedAt).toBeTruthy();
        expect(refreshed2.gate.resolutionReason).toBe('REJECTED');

        const notifs2 = await Notification.find({ userId: devA._id, orgId: orgA._id }).lean();
        expect(notifs2.some((n) => n.message.includes('Gate rejected: TF-151 can proceed'))).toBe(true);

        clientA.disconnect();
    });
});
