process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('TaskFlow STEP 5: Project & Task REST API', () => {
    let orgA;
    let orgB;
    let adminA;
    let managerA;
    let employeeA;
    let otherEmployeeA;
    let userB;

    let tokenAdminA;
    let tokenManagerA;
    let tokenEmployeeA;
    let tokenOtherEmployeeA;
    let tokenUserB;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        orgA = await Organization.create({ name: 'Org Alpha', nameLower: 'org alpha', slug: 'org-alpha' });
        orgB = await Organization.create({ name: 'Org Beta', nameLower: 'org beta', slug: 'org-beta' });

        adminA = await User.create({
            name: 'Admin A', email: 'admina@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'ADMIN' }],
        });
        managerA = await User.create({
            name: 'Manager A', email: 'managera@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'MANAGER' }],
        });
        employeeA = await User.create({
            name: 'Employee A', email: 'empa@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'EMPLOYEE' }],
        });
        otherEmployeeA = await User.create({
            name: 'Other Employee A', email: 'otherempa@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'EMPLOYEE' }],
        });
        userB = await User.create({
            name: 'User B', email: 'userb@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgB._id, role: 'ADMIN' }],
        });

        tokenAdminA = signToken(adminA._id);
        tokenManagerA = signToken(managerA._id);
        tokenEmployeeA = signToken(employeeA._id);
        tokenOtherEmployeeA = signToken(otherEmployeeA._id);
        tokenUserB = signToken(userB._id);
    });

    afterAll(async () => {
        await closeDB();
    });

    test('Project CRUD: role enforcement, unique key per org, Zod strictness, archive', async () => {
        // EMPLOYEE cannot create project
        const empRes = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ key: 'TF', name: 'TaskFlow' });
        expect(empRes.status).toBe(403);

        // Unknown field rejected by Zod .strict()
        const badRes = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ key: 'TF', name: 'TaskFlow', extraField: 'nope' });
        expect(badRes.status).toBe(400);

        // ADMIN creates project
        const createRes = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ key: 'TF', name: 'TaskFlow Core', description: 'Main board' });
        expect(createRes.status).toBe(201);
        expect(createRes.body.data.project.key).toBe('TF');

        const projectId = createRes.body.data.project._id;

        // Duplicate key in same org -> 409
        const dupRes = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${tokenManagerA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ key: 'TF', name: 'Duplicate' });
        expect(dupRes.status).toBe(409);

        // Same key in orgB -> 201
        const orgBRes = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${tokenUserB}`)
            .set('x-org-id', orgB._id.toString())
            .send({ key: 'TF', name: 'OrgB TaskFlow' });
        expect(orgBRes.status).toBe(201);

        // List projects in orgA only returns orgA's project
        const listRes = await request(app)
            .get('/api/projects')
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString());
        expect(listRes.status).toBe(200);
        expect(listRes.body.data.projects).toHaveLength(1);

        // Foreign org cannot GET project
        const crossRes = await request(app)
            .get(`/api/projects/${projectId}`)
            .set('Authorization', `Bearer ${tokenUserB}`)
            .set('x-org-id', orgB._id.toString());
        expect(crossRes.status).toBe(404);

        // MANAGER updates project
        const patchRes = await request(app)
            .patch(`/api/projects/${projectId}`)
            .set('Authorization', `Bearer ${tokenManagerA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ name: 'TaskFlow Renamed', leadId: managerA._id.toString() });
        expect(patchRes.status).toBe(200);
        expect(patchRes.body.data.project.name).toBe('TaskFlow Renamed');

        // EMPLOYEE cannot archive
        const empArchive = await request(app)
            .post(`/api/projects/${projectId}/archive`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString());
        expect(empArchive.status).toBe(403);

        // ADMIN archives project
        const archiveRes = await request(app)
            .post(`/api/projects/${projectId}/archive`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString());
        expect(archiveRes.status).toBe(200);
        expect(archiveRes.body.data.project.status).toBe('archived');
    });

    test('Task CRUD, filters, cursor pagination, move, blockers, graph, and soft archive', async () => {
        const projRes = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ key: 'ENG', name: 'Engineering' });
        const projectId = projRes.body.data.project._id;

        // Assigning to a user outside orgA is rejected with 400
        const badAssigneeRes = await request(app)
            .post(`/api/projects/${projectId}/tasks`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ title: 'Cross-org assign', assigneeId: userB._id.toString() });
        expect(badAssigneeRes.status).toBe(400);

        // Create 3 tasks
        const t1Res = await request(app)
            .post(`/api/projects/${projectId}/tasks`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString())
            .send({
                title: 'Build auth gateway',
                description: 'JWT and refresh rotation',
                status: 'todo',
                priority: 'high',
                assigneeId: employeeA._id.toString(),
                labels: ['backend', 'security'],
                estimateHours: 8,
                dueDate: '2026-12-10T00:00:00.000Z',
            });
        expect(t1Res.status).toBe(201);
        expect(t1Res.body.data.task.number).toBe(1);
        const t1 = t1Res.body.data.task;

        const t2Res = await request(app)
            .post(`/api/projects/${projectId}/tasks`)
            .set('Authorization', `Bearer ${tokenManagerA}`)
            .set('x-org-id', orgA._id.toString())
            .send({
                title: 'Wire task board UI',
                status: 'todo',
                priority: 'medium',
                labels: ['frontend'],
                estimateHours: 5,
                dueDate: '2026-12-15T00:00:00.000Z',
            });
        expect(t2Res.status).toBe(201);
        expect(t2Res.body.data.task.number).toBe(2);
        const t2 = t2Res.body.data.task;

        const t3Res = await request(app)
            .post(`/api/projects/${projectId}/tasks`)
            .set('Authorization', `Bearer ${tokenAdminA}`)
            .set('x-org-id', orgA._id.toString())
            .send({
                title: 'Write deployment docs',
                status: 'backlog',
                priority: 'low',
            });
        expect(t3Res.status).toBe(201);
        expect(t3Res.body.data.task.number).toBe(3);

        // Add blocker: t1 blocks t2
        const blockRes = await request(app)
            .post(`/api/tasks/${t2._id}/blockers`)
            .set('Authorization', `Bearer ${tokenManagerA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ blockerId: t1._id });
        expect(blockRes.status).toBe(200);

        // GET /api/tasks/:id includes isBlocked & blockedForHours
        const getT2 = await request(app)
            .get(`/api/tasks/${t2._id}`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString());
        expect(getT2.status).toBe(200);
        expect(getT2.body.data.task.isBlocked).toBe(true);
        expect(typeof getT2.body.data.task.blockedForHours).toBe('number');

        // Filter by isBlocked=true
        const blockedList = await request(app)
            .get(`/api/projects/${projectId}/tasks?isBlocked=true`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString());
        expect(blockedList.status).toBe(200);
        expect(blockedList.body.data.tasks.map((x) => x._id)).toEqual([t2._id]);

        // Filter by label + text search q
        const qList = await request(app)
            .get(`/api/projects/${projectId}/tasks?label=security&q=gateway`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString());
        expect(qList.status).toBe(200);
        expect(qList.body.data.tasks).toHaveLength(1);
        expect(qList.body.data.tasks[0]._id).toBe(t1._id);

        // Cursor pagination limit=2
        const page1 = await request(app)
            .get(`/api/projects/${projectId}/tasks?limit=2`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString());
        expect(page1.status).toBe(200);
        expect(page1.body.data.tasks).toHaveLength(2);
        expect(page1.body.data.nextCursor).toBeTruthy();

        const page2 = await request(app)
            .get(`/api/projects/${projectId}/tasks?limit=2&cursor=${page1.body.data.nextCursor}`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString());
        expect(page2.status).toBe(200);
        expect(page2.body.data.tasks).toHaveLength(1);
        expect(page2.body.data.nextCursor).toBeNull();

        // Blocker graph endpoint
        const graphRes = await request(app)
            .get(`/api/projects/${projectId}/blocker-graph`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString());
        expect(graphRes.status).toBe(200);
        expect(graphRes.body.data.rootCauses.map((r) => r.number)).toEqual([1]);

        // Move task with wrong expectedVersion -> 409
        const badMove = await request(app)
            .patch(`/api/tasks/${t1._id}/move`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ toStatus: 'in_progress', expectedVersion: 99 });
        expect(badMove.status).toBe(409);

        // Valid move -> 200
        const goodMove = await request(app)
            .patch(`/api/tasks/${t1._id}/move`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ toStatus: 'in_progress', expectedVersion: t1.version });
        expect(goodMove.status).toBe(200);
        expect(goodMove.body.data.task.status).toBe('in_progress');
        expect(goodMove.body.data.task.version).toBe(t1.version + 1);

        // Remove blocker -> 200
        const unblockRes = await request(app)
            .delete(`/api/tasks/${t2._id}/blockers/${t1._id}`)
            .set('Authorization', `Bearer ${tokenManagerA}`)
            .set('x-org-id', orgA._id.toString());
        expect(unblockRes.status).toBe(200);

        // Other employee cannot delete t1 (not reporter/manager/admin) -> 403
        const forbiddenDel = await request(app)
            .delete(`/api/tasks/${t1._id}`)
            .set('Authorization', `Bearer ${tokenOtherEmployeeA}`)
            .set('x-org-id', orgA._id.toString());
        expect(forbiddenDel.status).toBe(403);

        // Reporter employeeA can soft-archive t1 -> 200
        const reporterDel = await request(app)
            .delete(`/api/tasks/${t1._id}`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString());
        expect(reporterDel.status).toBe(200);

        // Soft-archived task is hidden from GET /api/tasks/:id -> 404
        const getArchived = await request(app)
            .get(`/api/tasks/${t1._id}`)
            .set('Authorization', `Bearer ${tokenEmployeeA}`)
            .set('x-org-id', orgA._id.toString());
        expect(getArchived.status).toBe(404);
    });
});
