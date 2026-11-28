const jwt = require('jsonwebtoken');
const generateToken = require('../src/utils/generateToken');
const { redact } = require('../src/utils/redact');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/modules/auth/user.model');
const { connectDB, clearDB, closeDB, setupTestContext } = require('./helpers');
const { protect } = require('../src/middlewares/auth.middleware');

describe('STEP 6: Auth & Token Hygiene', () => {
    let ctx;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        ctx = await setupTestContext('AuthHygieneTest');
    });

    afterAll(async () => {
        await closeDB();
    });

    describe('generateToken', () => {
        it('encodes { id } only and respects JWT_EXPIRES_IN (default 7d)', () => {
            const originalEnv = process.env.JWT_EXPIRES_IN;
            try {
                delete process.env.JWT_EXPIRES_IN;
                const token = generateToken(ctx.user._id);
                const decoded = jwt.decode(token);

                expect(decoded).toHaveProperty('id', ctx.user._id.toString());
                // Must not leak user email, role, or other fields into payload
                expect(decoded.email).toBeUndefined();
                expect(decoded.role).toBeUndefined();
                expect(decoded.organizations).toBeUndefined();

                // Default expiry should be 7 days (~604800s)
                const lifespanSeconds = decoded.exp - decoded.iat;
                expect(lifespanSeconds).toBeCloseTo(7 * 24 * 60 * 60, -2);
            } finally {
                process.env.JWT_EXPIRES_IN = originalEnv;
            }
        });

        it('respects custom JWT_EXPIRES_IN env setting', () => {
            const originalEnv = process.env.JWT_EXPIRES_IN;
            try {
                process.env.JWT_EXPIRES_IN = '1d';
                const token = generateToken(ctx.user._id);
                const decoded = jwt.decode(token);
                const lifespanSeconds = decoded.exp - decoded.iat;
                expect(lifespanSeconds).toBeCloseTo(24 * 60 * 60, -2);
            } finally {
                process.env.JWT_EXPIRES_IN = originalEnv;
            }
        });
    });

    describe('redact helper', () => {
        it('recursively redacts fields named password, token, secret, authorization', () => {
            const sensitiveObj = {
                user: 'admin',
                password: 'superSecretPassword',
                jwtToken: 'eyJhbGciOi...',
                apiSecret: 'shhh-1234',
                authorization: 'Bearer my-token',
                nested: {
                    userPassword: 'secret',
                    safeValue: 42,
                    deep: {
                        refreshToken: 'refresh-xyz'
                    }
                }
            };

            const sanitized = redact(sensitiveObj);

            expect(sanitized.password).toBe('[REDACTED]');
            expect(sanitized.jwtToken).toBe('[REDACTED]');
            expect(sanitized.apiSecret).toBe('[REDACTED]');
            expect(sanitized.authorization).toBe('[REDACTED]');
            expect(sanitized.nested.userPassword).toBe('[REDACTED]');
            expect(sanitized.nested.deep.refreshToken).toBe('[REDACTED]');
            expect(sanitized.user).toBe('admin');
            expect(sanitized.nested.safeValue).toBe(42);
        });
    });

    describe('login timing and identical error message', () => {
        it('returns identical 401 error message for non-existent user and wrong password', async () => {
            // Attempt 1: Non-existent user
            const resNonExistent = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'doesnotexist@example.com',
                    password: 'wrongpassword'
                });

            // Attempt 2: Existing user, wrong password
            const resWrongPass = await request(app)
                .post('/api/auth/login')
                .send({
                    email: ctx.user.email,
                    password: 'wrongpassword'
                });

            expect(resNonExistent.status).toBe(401);
            expect(resWrongPass.status).toBe(401);
            expect(resNonExistent.body.message).toBe('Invalid email or password');
            expect(resWrongPass.body.message).toBe('Invalid email or password');
        });
    });

    describe('protect middleware', () => {
        it('passes 401 errors using next(err)', async () => {
            const req = { headers: {} };
            const res = {};
            const next = jest.fn();

            await protect(req, res, next);

            expect(next).toHaveBeenCalledWith(
                expect.objectContaining({
                    message: expect.stringMatching(/not authorized/i),
                    statusCode: 401
                })
            );
        });
    });

    describe('PATCH /api/auth/me profile update (Settings.jsx contract)', () => {
        it('successfully updates name, delegationActive, and delegatedTo with matching schema', async () => {
            const delegateUser = await User.create({
                name: 'Delegate User',
                email: 'delegate@test.com',
                password: 'password123',
                organizations: [{ orgId: ctx.org._id, role: 'EMPLOYEE' }]
            });

            const res = await request(app)
                .patch('/api/auth/me')
                .set('Authorization', `Bearer ${ctx.userToken}`)
                .send({
                    name: 'Admin Renamed',
                    delegationActive: true,
                    delegatedTo: delegateUser._id.toString()
                });

            expect(res.status).toBe(200);
            expect(res.body.name).toBe('Admin Renamed');
            expect(res.body.delegationActive).toBe(true);
            expect(res.body.delegatedTo._id.toString()).toBe(delegateUser._id.toString());
        });

        it('accepts null delegatedTo when clearing delegation', async () => {
            const res = await request(app)
                .patch('/api/auth/me')
                .set('Authorization', `Bearer ${ctx.userToken}`)
                .send({
                    name: 'Admin Renamed',
                    delegationActive: false,
                    delegatedTo: null
                });

            expect(res.status).toBe(200);
            expect(res.body.delegationActive).toBe(false);
            expect(res.body.delegatedTo).toBeNull();
        });

        it('rejects rogue unknown keys with 400', async () => {
            const res = await request(app)
                .patch('/api/auth/me')
                .set('Authorization', `Bearer ${ctx.userToken}`)
                .send({
                    name: 'Admin Renamed',
                    hackerKey: 'injected'
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
        });
    });
});
