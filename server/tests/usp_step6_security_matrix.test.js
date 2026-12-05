process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Workflow = require('../src/modules/workflow/workflow.model');
const { Project } = require('../dist/modules/project/project.model');
const { Task } = require('../dist/modules/task/task.model');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('USP STEP 6: Tenancy, Permissions & Zod .strict() Matrix', () => {
    let orgA;
    let orgB;
    let adminA;
    let managerA;
    let employeeA;
    let hrA;
    let adminB;
    let taskA;
    let workflowA;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        orgA = await Organization.create({ name: 'Org A', nameLower: 'org a', slug: 'org-a' });
        orgB = await Organization.create({ name: 'Org B', nameLower: 'org b', slug: 'org-b' });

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
        hrA = await User.create({
            name: 'HR A', email: 'hra@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'HR' }],
        });
        adminB = await User.create({
            name: 'Admin B', email: 'adminb@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgB._id, role: 'ADMIN' }],
        });

        const projectA = await Project.create({
            orgId: orgA._id, key: 'SEC', name: 'Sec Project', createdBy: adminA._id,
        });
        taskA = await Task.create({
            orgId: orgA._id, projectId: projectA._id, number: 1, title: 'Gated Candidate',
            status: 'in_review', reporterId: adminA._id, order: 'a0',
            healthScore: { score: 50, reasons: ['Past due date'], computedAt: new Date() },
        });
        workflowA = await Workflow.create({
            orgId: orgA._id,
            title: 'Deploy Signoff',
            description: 'Signoff before prod deploy',
            type: 'APPROVAL',
            status: 'SUBMITTED',
            createdBy: adminA._id,
            approvalSteps: [{ level: 1, role: 'MANAGER', status: 'PENDING' }],
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    test('table-driven cross-org tenancy isolation for new USP endpoints', async () => {
        const tokenB = signToken(adminB._id);

        const cases = [
            {
                name: 'GET /api/tasks with foreign x-org-id -> 403',
                method: 'get',
                path: '/api/tasks?healthBelow=70',
                orgHeader: orgA._id.toString(),
                expectedStatus: 403,
            },
            {
                name: 'POST /api/tasks/:id/gate with own orgId targeting foreign task -> 404',
                method: 'post',
                path: `/api/tasks/${taskA._id}/gate`,
                orgHeader: orgB._id.toString(),
                body: { workflowId: workflowA._id.toString() },
                expectedStatus: 404,
            },
            {
                name: 'DELETE /api/tasks/:id/gate with own orgId targeting foreign task -> 404',
                method: 'delete',
                path: `/api/tasks/${taskA._id}/gate`,
                orgHeader: orgB._id.toString(),
                expectedStatus: 404,
            },
            {
                name: 'POST /api/tasks/:id/gate with foreign x-org-id -> 403',
                method: 'post',
                path: `/api/tasks/${taskA._id}/gate`,
                orgHeader: orgA._id.toString(),
                body: { workflowId: workflowA._id.toString() },
                expectedStatus: 403,
            },
        ];

        for (const c of cases) {
            let req = request(app)[c.method](c.path)
                .set('Authorization', `Bearer ${tokenB}`)
                .set('x-org-id', c.orgHeader);
            if (c.body) req = req.send(c.body);
            const res = await req;
            expect(res.status).toBe(c.expectedStatus);
        }
    });

    test('permission matrix for gate mutations and org task queries + Zod .strict()', async () => {
        const orgHeader = orgA._id.toString();

        // EMPLOYEE and HR cannot add/remove gates -> 403
        for (const actor of [employeeA, hrA]) {
            const actorToken = signToken(actor._id);
            const postRes = await request(app)
                .post(`/api/tasks/${taskA._id}/gate`)
                .set('Authorization', `Bearer ${actorToken}`)
                .set('x-org-id', orgHeader)
                .send({ workflowId: workflowA._id.toString() });
            expect(postRes.status).toBe(403);

            const delRes = await request(app)
                .delete(`/api/tasks/${taskA._id}/gate`)
                .set('Authorization', `Bearer ${actorToken}`)
                .set('x-org-id', orgHeader);
            expect(delRes.status).toBe(403);

            // Active members can query GET /api/tasks
            const listRes = await request(app)
                .get('/api/tasks?healthBelow=70')
                .set('Authorization', `Bearer ${actorToken}`)
                .set('x-org-id', orgHeader);
            expect(listRes.status).toBe(200);
            expect(listRes.body.data.tasks).toHaveLength(1);
        }

        // Zod .strict() rejects unknown keys on POST /gate
        const managerToken = signToken(managerA._id);
        const strictRes = await request(app)
            .post(`/api/tasks/${taskA._id}/gate`)
            .set('Authorization', `Bearer ${managerToken}`)
            .set('x-org-id', orgHeader)
            .send({ workflowId: workflowA._id.toString(), unexpected: 'field' });
        expect(strictRes.status).toBe(400);

        // MANAGER can attach and remove gate
        const okAdd = await request(app)
            .post(`/api/tasks/${taskA._id}/gate`)
            .set('Authorization', `Bearer ${managerToken}`)
            .set('x-org-id', orgHeader)
            .send({ workflowId: workflowA._id.toString() });
        expect(okAdd.status).toBe(200);

        const okDel = await request(app)
            .delete(`/api/tasks/${taskA._id}/gate`)
            .set('Authorization', `Bearer ${managerToken}`)
            .set('x-org-id', orgHeader);
        expect(okDel.status).toBe(200);
    });
});
