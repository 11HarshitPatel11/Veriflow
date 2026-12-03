process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');

const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('TaskFlow STEP 9: Tenancy Matrix, Permission Matrix, and Zod .strict()', () => {
    let orgA;
    let orgB;
    let adminA;
    let managerA;
    let empA;
    let reporterEmpA;
    let adminB;
    let tokenAdminA;
    let tokenManagerA;
    let tokenEmpA;
    let tokenReporterEmpA;
    let tokenAdminB;
    let projectA;
    let taskA1;
    let taskA2;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        orgA = await Organization.create({ name: 'Sec Org A', nameLower: 'sec org a', slug: 'sec-org-a' });
        orgB = await Organization.create({ name: 'Sec Org B', nameLower: 'sec org b', slug: 'sec-org-b' });

        adminA = await User.create({
            name: 'Admin A', email: 'admina@sec.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'ADMIN' }],
        });
        managerA = await User.create({
            name: 'Manager A', email: 'mgra@sec.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'MANAGER' }],
        });
        empA = await User.create({
            name: 'Emp A', email: 'empa@sec.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'EMPLOYEE' }],
        });
        reporterEmpA = await User.create({
            name: 'Reporter A', email: 'repa@sec.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'EMPLOYEE' }],
        });
        adminB = await User.create({
            name: 'Admin B', email: 'adminb@sec.test', password: 'Password123!',
            organizations: [{ orgId: orgB._id, role: 'ADMIN' }],
        });

        tokenAdminA = signToken(adminA._id);
        tokenManagerA = signToken(managerA._id);
        tokenEmpA = signToken(empA._id);
        tokenReporterEmpA = signToken(reporterEmpA._id);
        tokenAdminB = signToken(adminB._id);

        projectA = await Project.create({
            orgId: orgA._id, key: 'SEC', name: 'Security Proj', createdBy: adminA._id,
        });
        taskA1 = await Task.create({
            orgId: orgA._id, projectId: projectA._id, number: 1, title: 'T1',
            reporterId: reporterEmpA._id, order: 'a0',
        });
        taskA2 = await Task.create({
            orgId: orgA._id, projectId: projectA._id, number: 2, title: 'T2',
            reporterId: adminA._id, order: 'a1',
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('Tenancy matrix: Org A user with x-org-id=Org B gets 403 on every new endpoint', async () => {
        const pid = projectA._id.toString();
        const tid = taskA1._id.toString();
        const bid = taskA2._id.toString();
        const uid = empA._id.toString();

        const cases = [
            ['get', '/api/projects', undefined],
            ['post', '/api/projects', { key: 'XX', name: 'X' }],
            ['get', `/api/projects/${pid}`, undefined],
            ['patch', `/api/projects/${pid}`, { name: 'X' }],
            ['post', `/api/projects/${pid}/archive`, undefined],
            ['post', `/api/projects/${pid}/tasks`, { title: 'X' }],
            ['get', `/api/projects/${pid}/tasks`, undefined],
            ['get', `/api/projects/${pid}/blocker-graph`, undefined],
            ['get', `/api/tasks/${tid}`, undefined],
            ['patch', `/api/tasks/${tid}`, { title: 'X' }],
            ['patch', `/api/tasks/${tid}/move`, { toStatus: 'todo', expectedVersion: 1 }],
            ['delete', `/api/tasks/${tid}`, undefined],
            ['post', `/api/tasks/${tid}/blockers`, { blockerId: bid }],
            ['delete', `/api/tasks/${tid}/blockers/${bid}`, undefined],
            ['get', '/api/workload', undefined],
            ['patch', `/api/organizations/members/${uid}/capacity`, { capacityHours: 35 }],
        ];

        for (const [method, url, body] of cases) {
            const req = request(app)[method](url)
                .set('Authorization', `Bearer ${tokenAdminA}`)
                .set('x-org-id', orgB._id.toString());
            const res = body ? await req.send(body) : await req;
            expect(res.status).toBe(403);
        }
    });

    test('Cross-org resource isolation: Org B admin accessing Org A IDs gets 404', async () => {
        const pid = projectA._id.toString();
        const tid = taskA1._id.toString();
        const bid = taskA2._id.toString();
        const uid = empA._id.toString();

        const cases = [
            ['get', `/api/projects/${pid}`, undefined],
            ['patch', `/api/projects/${pid}`, { name: 'X' }],
            ['post', `/api/projects/${pid}/archive`, undefined],
            ['post', `/api/projects/${pid}/tasks`, { title: 'X' }],
            ['get', `/api/projects/${pid}/tasks`, undefined],
            ['get', `/api/projects/${pid}/blocker-graph`, undefined],
            ['get', `/api/tasks/${tid}`, undefined],
            ['patch', `/api/tasks/${tid}`, { title: 'X' }],
            ['patch', `/api/tasks/${tid}/move`, { toStatus: 'todo', expectedVersion: 1 }],
            ['delete', `/api/tasks/${tid}`, undefined],
            ['post', `/api/tasks/${tid}/blockers`, { blockerId: bid }],
            ['delete', `/api/tasks/${tid}/blockers/${bid}`, undefined],
            ['patch', `/api/organizations/members/${uid}/capacity`, { capacityHours: 35 }],
        ];

        for (const [method, url, body] of cases) {
            const req = request(app)[method](url)
                .set('Authorization', `Bearer ${tokenAdminB}`)
                .set('x-org-id', orgB._id.toString());
            const res = body ? await req.send(body) : await req;
            expect(res.status).toBe(404);
        }
    });

    test('Role x Action permission matrix & Zod .strict() unknown key rejection', async () => {
        const pid = projectA._id.toString();
        const tid = taskA1._id.toString();
        const uid = empA._id.toString();

        // Role matrix checks
        expect(
            (await request(app).post('/api/projects').set('Authorization', `Bearer ${tokenEmpA}`).set('x-org-id', orgA._id.toString()).send({ key: 'NO', name: 'No' })).status
        ).toBe(403);
        expect(
            (await request(app).patch(`/api/projects/${pid}`).set('Authorization', `Bearer ${tokenEmpA}`).set('x-org-id', orgA._id.toString()).send({ name: 'No' })).status
        ).toBe(403);
        expect(
            (await request(app).post(`/api/projects/${pid}/archive`).set('Authorization', `Bearer ${tokenEmpA}`).set('x-org-id', orgA._id.toString())).status
        ).toBe(403);
        expect(
            (await request(app).patch(`/api/organizations/members/${uid}/capacity`).set('Authorization', `Bearer ${tokenManagerA}`).set('x-org-id', orgA._id.toString()).send({ capacityHours: 32 })).status
        ).toBe(403);
        expect(
            (await request(app).delete(`/api/tasks/${tid}`).set('Authorization', `Bearer ${tokenEmpA}`).set('x-org-id', orgA._id.toString())).status
        ).toBe(403);
        expect(
            (await request(app).delete(`/api/tasks/${tid}`).set('Authorization', `Bearer ${tokenReporterEmpA}`).set('x-org-id', orgA._id.toString())).status
        ).toBe(200);

        // Zod .strict() unknown key rejection on every body endpoint
        const strictCases = [
            ['post', '/api/projects', { key: 'ZZ', name: 'Z', unknownKey: 1 }],
            ['patch', `/api/projects/${pid}`, { name: 'Z', unknownKey: 1 }],
            ['post', `/api/projects/${pid}/tasks`, { title: 'Z', unknownKey: 1 }],
            ['patch', `/api/tasks/${taskA2._id}`, { title: 'Z', unknownKey: 1 }],
            ['patch', `/api/tasks/${taskA2._id}/move`, { toStatus: 'todo', expectedVersion: 1, unknownKey: 1 }],
            ['post', `/api/tasks/${taskA2._id}/blockers`, { blockerId: taskA2._id.toString(), unknownKey: 1 }],
            ['patch', `/api/organizations/members/${uid}/capacity`, { capacityHours: 32, unknownKey: 1 }],
        ];

        for (const [method, url, body] of strictCases) {
            const res = await request(app)[method](url)
                .set('Authorization', `Bearer ${tokenAdminA}`)
                .set('x-org-id', orgA._id.toString())
                .send(body);
            expect(res.status).toBe(400);
        }
    });
});
