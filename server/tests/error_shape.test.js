const request = require('supertest');
const app = require('../src/app');
const { connectDB, clearDB, closeDB, setupTestContext } = require('./helpers');

describe('Unified Error Response Shape (Item C)', () => {
    let ctxA;
    let ctxB;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        ctxA = await setupTestContext('ErrorShapeA');
        ctxB = await setupTestContext('ErrorShapeB');
    });

    afterAll(async () => {
        await closeDB();
    });

    const assertStandardErrorShape = (res, expectedStatus, expectedCode) => {
        expect(res.status).toBe(expectedStatus);
        expect(res.body.success).toBe(false);
        expect(typeof res.body.message).toBe('string');
        expect(res.body.message.length).toBeGreaterThan(0);

        expect(res.body.error).toBeDefined();
        expect(typeof res.body.error).toBe('object');
        expect(typeof res.body.error.message).toBe('string');
        expect(res.body.error.message.length).toBeGreaterThan(0);

        if (expectedCode) {
            expect(res.body.error.code).toBe(expectedCode);
        } else {
            expect(typeof res.body.error.code).toBe('string');
        }

        expect(res.body.error.requestId).toBeDefined();
        expect(res.headers['x-request-id']).toBeDefined();
        expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
    };

    it('401 UNAUTHORIZED: protects endpoints when token is missing', async () => {
        const res = await request(app).get('/api/calendar');
        assertStandardErrorShape(res, 401, 'UNAUTHORIZED');
        expect(res.body.message).toMatch(/Not authorized/i);
    });

    it('401 UNAUTHORIZED: protects endpoints when token is malformed', async () => {
        const res = await request(app)
            .get('/api/calendar')
            .set('Authorization', 'Bearer invalid-token-xyz');
        assertStandardErrorShape(res, 401, 'UNAUTHORIZED');
        expect(res.body.message).toMatch(/token failed/i);
    });

    it('403 FORBIDDEN: tenantGuard rejects missing x-org-id header', async () => {
        const res = await request(app)
            .get('/api/calendar')
            .set('Authorization', `Bearer ${ctxA.userToken}`);
        assertStandardErrorShape(res, 403, 'FORBIDDEN');
        expect(res.body.message).toMatch(/Organization ID is required in headers/i);
    });

    it('403 FORBIDDEN: tenantGuard rejects foreign organization ID', async () => {
        const res = await request(app)
            .get('/api/calendar')
            .set('Authorization', `Bearer ${ctxA.userToken}`)
            .set('x-org-id', ctxB.org._id.toString());
        assertStandardErrorShape(res, 403, 'FORBIDDEN');
        expect(res.body.message).toMatch(/You do not belong to this organization/i);
    });

    it('403 FORBIDDEN: restrictTo rejects unauthorized roles', async () => {
        const res = await request(app)
            .post(`/api/orgs/${ctxA.org._id}/invites`)
            .set('Authorization', `Bearer ${ctxA.userToken}`)
            .set('x-org-id', ctxA.org._id.toString())
            .send({
                email: 'invited@test.com',
                role: 'MANAGER'
            });
        assertStandardErrorShape(res, 403, 'FORBIDDEN');
        expect(res.body.message).toMatch(/permission/i);
    });

    it('400 BAD_REQUEST: validate middleware rejects invalid Zod payloads', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Bad Payload',
                email: 'not-valid-email'
            });
        assertStandardErrorShape(res, 400, 'VALIDATION_ERROR');
        expect(res.body.message).toMatch(/Validation failed/i);
        expect(res.body.errors).toBeDefined();
    });

    it('404 NOT_FOUND: 404 handler returns standardized error shape', async () => {
        const res = await request(app).get('/api/completely-nonexistent-endpoint-abc');
        assertStandardErrorShape(res, 404, 'NOT_FOUND');
        expect(res.body.message).toMatch(/Route .* not found/i);
    });

    it('409 CONFLICT: registration duplicate org name returns standardized shape', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'New Person',
                email: `unique_${Date.now()}@orbit.test`,
                password: 'password123',
                orgName: ctxA.org.name.toLowerCase() // existing case-insensitive org
            });
        assertStandardErrorShape(res, 409, 'CONFLICT');
        expect(res.body.message).toMatch(/Organization name taken/i);
    });

    it('429 RATE_LIMIT_EXCEEDED: rate limiter error handler returns standardized shape', async () => {
        // Trigger 11 requests on authLimiter with x-test-rate-limit
        let lastRes;
        for (let i = 0; i < 11; i++) {
            lastRes = await request(app)
                .post('/api/auth/login')
                .set('x-test-rate-limit', 'true')
                .send({ email: 'rate@test.com', password: 'wrong' });
        }
        assertStandardErrorShape(lastRes, 429, 'RATE_LIMIT_EXCEEDED');
        expect(lastRes.body.message).toMatch(/Too many authentication attempts/i);
    });
});
