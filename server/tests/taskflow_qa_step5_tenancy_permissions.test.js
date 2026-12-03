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
const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('QA STEP 5: Explicit Cross-Tenant Isolation & 5-Role Permission Matrix', () => {
    let server;
    let baseUrl;
    let orgA;
    let orgB;
    let users;
    let tokens;
    let userB;
    let tokenB;

    beforeAll(async () => {
        await connectDB();
        server = http.createServer(app);
        initSocket(server);
        await new Promise((resolve) => server.listen(0, resolve));
        baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    beforeEach(async () => {
        await clearDB();
        orgA = await Organization.create({ name: 'Perm Org A', nameLower: 'perm org a', slug: 'perm-org-a' });
        orgB = await Organization.create({ name: 'Perm Org B', nameLower: 'perm org b', slug: 'perm-org-b' });

        users = {};
        tokens = {};
        for (const role of ['ADMIN', 'MANAGER', 'HR', 'FINANCE', 'EMPLOYEE']) {
            const u = await User.create({
                name: `${role} User`,
                email: `${role.toLowerCase()}@perm.test`,
                password: 'Password123!',
                organizations: [{ orgId: orgA._id, role, capacityHours: 40 }],
            });
            users[role] = u;
            tokens[role] = signToken(u._id);
        }

        userB = await User.create({
            name: 'Org B User',
            email: 'userb@perm.test',
            password: 'Password123!',
            organizations: [{ orgId: orgB._id, role: 'ADMIN', capacityHours: 40 }],
        });
        tokenB = signToken(userB._id);
    });

    afterAll(async () => {
        try {
            getIo().close();
        } catch {
            // ignore
        }
        await new Promise((resolve) => server.close(resolve));
        await closeDB();
    });

    test('explicit cross-tenant protections: capacity PATCH, task assignee, blocker, and join_project', async () => {
        const projA = await Project.create({ orgId: orgA._id, key: 'PA', name: 'Proj A', createdBy: users.ADMIN._id });
        const projB = await Project.create({ orgId: orgB._id, key: 'PB', name: 'Proj B', createdBy: userB._id });
        const taskA = await Task.create({ orgId: orgA._id, projectId: projA._id, number: 1, title: 'A1', reporterId: users.ADMIN._id, order: 'a0' });
        const taskB = await Task.create({ orgId: orgB._id, projectId: projB._id, number: 1, title: 'B1', reporterId: userB._id, order: 'a0' });

        // 1. Capacity PATCH with a userId from another org -> 404 and NO change in DB
        const capRes = await request(app)
            .patch(`/api/organizations/members/${userB._id}/capacity`)
            .set('Authorization', `Bearer ${tokens.ADMIN}`)
            .set('x-org-id', orgA._id.toString())
            .send({ capacityHours: 12 });
        expect(capRes.status).toBe(404);
        const userBAfter = await User.findById(userB._id).lean();
        expect(userBAfter.organizations[0].capacityHours).toBe(40);

        // 2. Assigning a task (create + update) to a user of another org -> 400
        const createAssignRes = await request(app)
            .post(`/api/projects/${projA._id}/tasks`)
            .set('Authorization', `Bearer ${tokens.ADMIN}`)
            .set('x-org-id', orgA._id.toString())
            .send({ title: 'Cross assign', assigneeId: userB._id.toString() });
        expect(createAssignRes.status).toBe(400);

        const patchAssignRes = await request(app)
            .patch(`/api/tasks/${taskA._id}`)
            .set('Authorization', `Bearer ${tokens.ADMIN}`)
            .set('x-org-id', orgA._id.toString())
            .send({ assigneeId: userB._id.toString() });
        expect(patchAssignRes.status).toBe(400);

        // 3. Adding a blocker from another org's task -> 404
        const blockRes = await request(app)
            .post(`/api/tasks/${taskA._id}/blockers`)
            .set('Authorization', `Bearer ${tokens.ADMIN}`)
            .set('x-org-id', orgA._id.toString())
            .send({ blockerId: taskB._id.toString() });
        expect(blockRes.status).toBe(404);

        // 4. join_project of a foreign project -> rejected
        const clientB = new Client(baseUrl, { auth: { token: tokenB }, transports: ['websocket'] });
        await new Promise((resolve) => clientB.on('connect', resolve));
        const joinAck = await new Promise((resolve) => {
            clientB.emit('join_project', { projectId: projA._id.toString() }, (ack) => resolve(ack));
        });
        expect(joinAck.success).toBe(false);
        clientB.disconnect();
    });

    test('full role x action permission matrix across ADMIN, MANAGER, HR, FINANCE, EMPLOYEE', async () => {
        const roles = ['ADMIN', 'MANAGER', 'HR', 'FINANCE', 'EMPLOYEE'];
        const projA = await Project.create({ orgId: orgA._id, key: 'MAT', name: 'Matrix Proj', createdBy: users.ADMIN._id, taskCounter: 1 });
        const adminTask = await Task.create({
            orgId: orgA._id, projectId: projA._id, number: 1, title: 'Admin Task',
            reporterId: users.ADMIN._id, order: 'a0',
        });

        for (const role of roles) {
            const tok = tokens[role];
            const hdr = { Authorization: `Bearer ${tok}`, 'x-org-id': orgA._id.toString() };
            const isLeader = role === 'ADMIN' || role === 'MANAGER';

            // POST /api/projects
            const createProj = await request(app).post('/api/projects').set(hdr).send({ key: `P${role.slice(0, 3)}`, name: `Proj ${role}` });
            expect(createProj.status).toBe(isLeader ? 201 : 403);

            // PATCH /api/projects/:id
            const patchProj = await request(app).patch(`/api/projects/${projA._id}`).set(hdr).send({ name: `Renamed by ${role}` });
            expect(patchProj.status).toBe(isLeader ? 200 : 403);

            // PATCH /api/organizations/members/:userId/capacity (ADMIN only)
            const capPatch = await request(app).patch(`/api/organizations/members/${users.EMPLOYEE._id}/capacity`).set(hdr).send({ capacityHours: 35 });
            expect(capPatch.status).toBe(role === 'ADMIN' ? 200 : 403);

            // GET /api/workload (all roles)
            const wlGet = await request(app).get('/api/workload').set(hdr);
            expect(wlGet.status).toBe(200);

            // POST /api/projects/:id/tasks (all roles)
            const taskCreate = await request(app).post(`/api/projects/${projA._id}/tasks`).set(hdr).send({ title: `Task by ${role}` });
            expect(taskCreate.status).toBe(201);

            // DELETE /api/tasks/:id on Admin's task (ADMIN/MANAGER allowed; HR/FINANCE/EMPLOYEE -> 403)
            if (!isLeader) {
                const delOther = await request(app).delete(`/api/tasks/${adminTask._id}`).set(hdr);
                expect(delOther.status).toBe(403);
            }
            // Reporter can delete their own task
            const delOwn = await request(app).delete(`/api/tasks/${taskCreate.body.data.task._id}`).set(hdr);
            expect(delOwn.status).toBe(200);
        }

        // POST /api/projects/:id/archive: HR/FINANCE/EMPLOYEE -> 403; MANAGER -> 200
        for (const r of ['HR', 'FINANCE', 'EMPLOYEE']) {
            const archFail = await request(app)
                .post(`/api/projects/${projA._id}/archive`)
                .set('Authorization', `Bearer ${tokens[r]}`)
                .set('x-org-id', orgA._id.toString());
            expect(archFail.status).toBe(403);
        }
        const archOk = await request(app)
            .post(`/api/projects/${projA._id}/archive`)
            .set('Authorization', `Bearer ${tokens.MANAGER}`)
            .set('x-org-id', orgA._id.toString());
        expect(archOk.status).toBe(200);
    });
});
