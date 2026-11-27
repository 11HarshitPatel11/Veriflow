const request = require('supertest');
const app = require('../src/app');
const { connectDB, clearDB, closeDB, setupTestContext, createOrg, createUser, createToken } = require('./helpers');

describe('STEP 1: tenantGuard & Cross-Tenant Isolation', () => {
    let ctxA;
    let ctxB;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        ctxA = await setupTestContext('A');
        ctxB = await setupTestContext('B');
    });

    afterAll(async () => {
        await closeDB();
    });

    it('rejects requests missing x-org-id with 403 on tenant-scoped routes', async () => {
        const res = await request(app)
            .get('/api/calendar')
            .set('Authorization', `Bearer ${ctxA.userToken}`);
        expect(res.status).toBe(403);
    });

    it('rejects requests with malformed x-org-id with 403', async () => {
        const res = await request(app)
            .get('/api/calendar')
            .set('Authorization', `Bearer ${ctxA.userToken}`)
            .set('x-org-id', 'not-a-valid-object-id');
        expect(res.status).toBe(403);
    });

    it('rejects user of Org A sending x-org-id of Org B with 403 across all modules', async () => {
        const foreignOrgId = ctxB.org._id.toString();
        const headers = {
            Authorization: `Bearer ${ctxA.userToken}`,
            'x-org-id': foreignOrgId
        };

        // 1. Calendar
        const calRes = await request(app).get('/api/calendar').set(headers);
        expect(calRes.status).toBe(403);

        // 2. Channels
        const chanRes = await request(app).get('/api/communication/channels').set(headers);
        expect(chanRes.status).toBe(403);

        // 3. Announcements
        const annRes = await request(app).get('/api/communication/announcements').set(headers);
        expect(annRes.status).toBe(403);

        // 4. Direct Messages
        const dmRes = await request(app).get('/api/communication/dm').set(headers);
        expect(dmRes.status).toBe(403);

        // 5. Workflows
        const wfRes = await request(app).get('/api/workflows').set(headers);
        expect(wfRes.status).toBe(403);

        // 6. Auth Users
        const usersRes = await request(app).get('/api/auth/users').set(headers);
        expect(usersRes.status).toBe(403);
    });

    it('rejects request when URL :orgId does not match x-org-id header with 403', async () => {
        const res = await request(app)
            .get(`/api/orgs/${ctxB.org._id}/invites`)
            .set('Authorization', `Bearer ${ctxA.userToken}`)
            .set('x-org-id', ctxA.org._id.toString());

        expect(res.status).toBe(403);
        expect(res.body.message).toMatch(/URL orgId parameter does not match active x-org-id header/i);
    });

    it('restricts POST /api/communication/announcements to ADMIN only', async () => {
        // Employee in Org A attempts to post announcement
        const res = await request(app)
            .post('/api/communication/announcements')
            .set(ctxA.userHeaders)
            .send({
                title: 'Unauthorized Announcement',
                content: 'Should be blocked'
            });
        expect(res.status).toBe(403);

        // Admin in Org A can post announcement
        const adminRes = await request(app)
            .post('/api/communication/announcements')
            .set(ctxA.adminHeaders)
            .send({
                title: 'Official Announcement',
                content: 'Allowed for admin'
            });
        expect(adminRes.status).toBe(201);
    });
});
