const request = require('supertest');
const app = require('../src/app');
const { connectDB, clearDB, closeDB, setupTestContext, createToken } = require('./helpers');

describe('STEP 7: Strict Zod Validation Across All Modules', () => {
    let ctx;
    let headers;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        ctx = await setupTestContext('ValidationTest');
        headers = ctx.adminHeaders;
    });

    afterAll(async () => {
        await closeDB();
    });

    it('Module 1 (Auth): rejects registration with invalid email and unknown keys', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test User',
                email: 'not-an-email',
                password: 'password123',
                unknownField: 'malicious'
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.errors).toBeDefined();
    });

    it('Module 2 (Workflow): rejects workflow creation with unknown keys and invalid type', async () => {
        const res = await request(app)
            .post('/api/workflows')
            .set(headers)
            .send({
                type: 'INVALID_TYPE',
                title: 'Test Workflow',
                description: 'Valid description',
                hackerField: 123
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 2 (Workflow): rejects invalid ObjectId params', async () => {
        const res = await request(app)
            .get('/api/workflows/not-a-valid-object-id')
            .set(headers);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 3 (Comment): rejects comment with empty message or unknown keys', async () => {
        const res = await request(app)
            .post(`/api/workflows/${ctx.org._id}/comments`)
            .set(headers)
            .send({
                message: '',
                extraKey: 'not allowed'
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 4 (Audit): rejects invalid query limit parameter', async () => {
        const res = await request(app)
            .get('/api/audit?limit=invalid-number')
            .set(headers);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 5 (Notification): rejects mark-as-read with invalid ObjectId', async () => {
        const res = await request(app)
            .patch('/api/notifications/invalid-id/read')
            .set(headers);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 6 (Role): rejects role creation with missing permissions or unknown keys', async () => {
        const res = await request(app)
            .post('/api/roles')
            .set(headers)
            .send({
                name: 'CustomRole',
                injected: 'bad'
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 6 (Role): rejects role with invalid permission module or empty actions with 400', async () => {
        const res = await request(app)
            .post('/api/roles')
            .set(headers)
            .send({
                name: 'BadPermRole',
                permissions: [{ module: 'NON_EXISTENT_MODULE', actions: ['READ'] }]
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 7 (Communication): rejects announcement with invalid priority or unknown keys', async () => {
        const res = await request(app)
            .post('/api/communication/announcements')
            .set(headers)
            .send({
                title: 'Announcement',
                content: 'Some content',
                priority: 'SUPER_URGENT_INVALID',
                rogueKey: true
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 7 (Communication): rejects announcement with non-canonical uppercase priority URGENT with 400', async () => {
        const res = await request(app)
            .post('/api/communication/announcements')
            .set(headers)
            .send({
                title: 'Announcement',
                content: 'Some content',
                priority: 'URGENT'
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 7 (Communication): rejects channel creation with non-canonical isPrivate key with 400', async () => {
        const res = await request(app)
            .post('/api/communication/channels')
            .set(headers)
            .send({
                name: 'secret-channel',
                isPrivate: true
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 8 (Calendar): rejects event creation with missing start/end dates', async () => {
        const res = await request(app)
            .post('/api/calendar')
            .set(headers)
            .send({
                title: 'Team Sync'
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 8 (Calendar): rejects event creation using old non-canonical start/end keys with 400', async () => {
        const res = await request(app)
            .post('/api/calendar')
            .set(headers)
            .send({
                title: 'Legacy Sync',
                start: '2026-12-01T10:00:00.000Z',
                end: '2026-12-01T11:00:00.000Z'
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it('Module 9 (Invite): rejects invite with invalid role enum and unknown keys', async () => {
        const res = await request(app)
            .post('/api/invites')
            .set(headers)
            .send({
                email: 'test@invite.com',
                role: 'SUPER_ROOT_ADMIN',
                hack: 1
            });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });
});
