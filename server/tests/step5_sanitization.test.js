const request = require('supertest');
const app = require('../src/app');
const User = require('../src/modules/auth/user.model');
const { connectDB, clearDB, closeDB, setupTestContext } = require('./helpers');
const { z } = require('zod');
const validate = require('../src/middlewares/validate.middleware');

describe('STEP 5: Middleware Order, Sanitization & Security Hardening', () => {
    let ctx;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        ctx = await setupTestContext('SanitizeTest');
    });

    afterAll(async () => {
        await closeDB();
    });

    it('rejects NoSQL injection {"email":{"$gt":""}} login attempt and does not authenticate', async () => {
        // Create user with known password
        const user = await User.create({
            name: 'Target User',
            email: 'target@example.com',
            password: 'CorrectPassword123!',
            organizations: [{ orgId: ctx.org._id, role: 'ADMIN' }]
        });

        // Attempt NoSQL injection login
        const res = await request(app)
            .post('/api/auth/login')
            .send({
                email: { $gt: '' },
                password: 'CorrectPassword123!'
            });

        // Must NOT succeed (must be 400 or 401, not 200)
        expect(res.status).not.toBe(200);
        expect([400, 401]).toContain(res.status);
        expect(res.body.token).toBeUndefined();
    });

    it('rejects payloads exceeding 100kb limit with 413 Payload Too Large', async () => {
        const largeString = 'a'.repeat(105 * 1024);
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: 'test@example.com', password: largeString });

        expect(res.status).toBe(413);
    });

    it('returns standard 404 for unknown routes before reaching error handler', async () => {
        const res = await request(app).get('/api/unknown/nonexistent-route');
        expect(res.status).toBe(404);
        expect(res.body.message).toMatch(/not found/i);
    });

    it('validate middleware populates req.body with parsed output and formats err.issues correctly', async () => {
        const testSchema = z.object({
            body: z.object({
                num: z.string().transform(val => Number(val)),
                name: z.string().min(2)
            })
        });

        const middleware = validate(testSchema);

        // Test failure case
        const mockReqFail = { body: { num: 'not-a-number', name: 'a' }, query: {}, params: {} };
        const mockResFail = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        const mockNextFail = jest.fn();

        middleware(mockReqFail, mockResFail, mockNextFail);

        expect(mockResFail.status).toHaveBeenCalledWith(400);
        expect(mockResFail.json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: false,
                message: 'Validation failed',
                errors: expect.any(Array)
            })
        );
        expect(mockNextFail).not.toHaveBeenCalled();

        // Test success case with transformation
        const mockReqSuccess = { body: { num: '42', name: 'Valid Name' }, query: {}, params: {} };
        const mockResSuccess = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const mockNextSuccess = jest.fn();

        middleware(mockReqSuccess, mockResSuccess, mockNextSuccess);

        expect(mockNextSuccess).toHaveBeenCalled();
        expect(mockReqSuccess.body.num).toBe(42);
    });
});
