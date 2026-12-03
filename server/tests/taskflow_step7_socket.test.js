process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const http = require('http');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { io: Client } = require('socket.io-client');
const app = require('../src/app');
const { initSocket, getIo, evictUserFromOrg } = require('../src/socket');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('TaskFlow STEP 7: Real-Time project_<id> Socket.io Room', () => {
    let server;
    let baseUrl;
    let orgA;
    let orgB;
    let userA;
    let userB;
    let tokenA;
    let tokenB;

    beforeAll(async () => {
        await connectDB();
        server = http.createServer(app);
        initSocket(server);
        await new Promise((resolve) => server.listen(0, resolve));
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
    });

    beforeEach(async () => {
        await clearDB();
        orgA = await Organization.create({ name: 'Socket Org A', nameLower: 'socket org a', slug: 'socket-org-a' });
        orgB = await Organization.create({ name: 'Socket Org B', nameLower: 'socket org b', slug: 'socket-org-b' });

        userA = await User.create({
            name: 'User A', email: 'socka@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'ADMIN' }],
        });
        userB = await User.create({
            name: 'User B', email: 'sockb@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgB._id, role: 'ADMIN' }],
        });

        tokenA = signToken(userA._id);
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

    test('rejects foreign-org join_project, delivers task events with version, and evicts on org removal', async () => {
        const projRes = await request(app)
            .post('/api/projects')
            .set('Authorization', `Bearer ${tokenA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ key: 'RT', name: 'Realtime Board' });
        const projectId = projRes.body.data.project._id;

        const clientA = new Client(baseUrl, { auth: { token: tokenA }, transports: ['websocket'] });
        const clientB = new Client(baseUrl, { auth: { token: tokenB }, transports: ['websocket'] });

        await Promise.all([
            new Promise((resolve) => clientA.on('connect', resolve)),
            new Promise((resolve) => clientB.on('connect', resolve)),
        ]);

        // Foreign user B cannot join orgA's project
        const joinB = await new Promise((resolve) => {
            clientB.emit('join_project', { projectId }, (ack) => resolve(ack));
        });
        expect(joinB.success).toBe(false);

        // Org A user joins project
        const joinA = await new Promise((resolve) => {
            clientA.emit('join_project', { projectId }, (ack) => resolve(ack));
        });
        expect(joinA.success).toBe(true);

        // Listen for task_created, task_moved, task_deleted
        const events = [];
        clientA.on('task_created', (p) => events.push({ event: 'task_created', payload: p }));
        clientA.on('task_moved', (p) => events.push({ event: 'task_moved', payload: p }));
        clientA.on('task_deleted', (p) => events.push({ event: 'task_deleted', payload: p }));

        const tRes = await request(app)
            .post(`/api/projects/${projectId}/tasks`)
            .set('Authorization', `Bearer ${tokenA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ title: 'Live Card', description: 'Should not be broadcast', status: 'todo' });
        const task = tRes.body.data.task;

        await request(app)
            .patch(`/api/tasks/${task._id}/move`)
            .set('Authorization', `Bearer ${tokenA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ toStatus: 'in_progress', expectedVersion: task.version });

        await request(app)
            .delete(`/api/tasks/${task._id}`)
            .set('Authorization', `Bearer ${tokenA}`)
            .set('x-org-id', orgA._id.toString());

        await new Promise((r) => setTimeout(r, 150));

        expect(events.map((e) => e.event)).toEqual(['task_created', 'task_moved', 'task_deleted']);
        expect(events[0].payload).toMatchObject({
            taskId: task._id,
            projectId,
            version: 1,
        });
        expect(events[0].payload.description).toBeUndefined();
        expect(events[1].payload).toMatchObject({
            taskId: task._id,
            projectId,
            version: 2,
            status: 'in_progress',
        });

        // Evict userA from orgA -> userA's socket leaves project_<id>
        await evictUserFromOrg(userA._id.toString(), orgA._id.toString());

        const t2Res = await request(app)
            .post(`/api/projects/${projectId}/tasks`)
            .set('Authorization', `Bearer ${tokenA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ title: 'After Eviction', status: 'todo' });
        expect(t2Res.status).toBe(201);

        await new Promise((r) => setTimeout(r, 100));
        // Still only 3 events; evicted socket did not receive the 4th
        expect(events).toHaveLength(3);

        clientA.disconnect();
        clientB.disconnect();
    });
});
