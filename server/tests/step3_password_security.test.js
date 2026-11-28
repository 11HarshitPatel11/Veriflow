const request = require('supertest');
const mongoose = require('mongoose');
const crypto = require('crypto');
const app = require('../src/app');
const User = require('../src/modules/auth/user.model');
const Session = require('../src/modules/auth/session.model');
const { connectDB, clearDB, closeDB } = require('./helpers');
const { generateAccessToken } = require('../src/modules/auth/token.service');

describe('STEP 3: Password Reset & Account Security', () => {
    let testUser;
    const initialPassword = 'SecurePassword123!';
    const userEmail = 'securitytest@orbit.local';

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();

        testUser = await User.create({
            name: 'Security Test User',
            email: userEmail,
            password: initialPassword,
            emailVerifiedAt: new Date(),
            organizations: []
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    describe('Password Policy', () => {
        it('rejects passwords shorter than 10 characters with 400', async () => {
            const res = await request(app)
                .post('/api/auth/register')
                .send({
                    name: 'Short Pass',
                    email: 'short@orbit.local',
                    password: 'Pass1!' // 6 chars (fails min 10)
                });

            expect(res.status).toBe(400);
        });

        it('rejects common passwords (e.g. password123, 1234567890) with 400', async () => {
            const res = await request(app)
                .post('/api/auth/register')
                .send({
                    name: 'Common Pass',
                    email: 'common@orbit.local',
                    password: 'password123'
                });

            expect(res.status).toBe(400);
        });

        it('rejects passwords equal to the email address with 400', async () => {
            const email = 'myemailtest@orbit.local';
            const res = await request(app)
                .post('/api/auth/register')
                .send({
                    name: 'Email Pass',
                    email,
                    password: email
                });

            expect(res.status).toBe(400);
        });
    });

    describe('Password Reset', () => {
        it('POST /auth/forgot-password returns generic 200 response for existing and non-existing users', async () => {
            const res1 = await request(app)
                .post('/api/auth/forgot-password')
                .send({ email: userEmail });

            expect(res1.status).toBe(200);
            expect(res1.body.success).toBe(true);

            // User has 30-min reset token in DB
            const user = await User.findById(testUser._id).select('+resetPasswordToken +resetPasswordExpire');
            expect(user.resetPasswordToken).toBeDefined();
            expect(user.resetPasswordExpire.getTime()).toBeGreaterThan(Date.now() + 25 * 60 * 1000);

            // Non-existent user also returns 200 (prevents enumeration)
            const res2 = await request(app)
                .post('/api/auth/forgot-password')
                .send({ email: 'nobody@orbit.local' });

            expect(res2.status).toBe(200);
            expect(res2.body.success).toBe(true);
        });

        it('POST /auth/reset-password/:token sets new password and REVOKES ALL SESSIONS', async () => {
            // Create 2 active sessions for the user
            const s1 = await Session.create({
                userId: testUser._id,
                tokenHash: 'h1',
                familyId: crypto.randomUUID(),
                expiresAt: new Date(Date.now() + 86400000)
            });
            const s2 = await Session.create({
                userId: testUser._id,
                tokenHash: 'h2',
                familyId: crypto.randomUUID(),
                expiresAt: new Date(Date.now() + 86400000)
            });

            // Set reset token
            const rawToken = crypto.randomBytes(32).toString('hex');
            testUser.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
            testUser.resetPasswordExpire = new Date(Date.now() + 30 * 60 * 1000);
            await testUser.save();

            const newPassword = 'BrandNewPassword123!';
            const res = await request(app)
                .post(`/api/auth/reset-password/${rawToken}`)
                .send({ password: newPassword });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);

            // Verify old sessions are revoked
            const checkS1 = await Session.findById(s1._id);
            const checkS2 = await Session.findById(s2._id);
            expect(checkS1.revokedAt).not.toBeNull();
            expect(checkS2.revokedAt).not.toBeNull();

            // Verify user can log in with new password
            const loginRes = await request(app)
                .post('/api/auth/login')
                .send({ email: userEmail, password: newPassword });

            expect(loginRes.status).toBe(200);
        });
    });

    describe('Change Password', () => {
        it('POST /auth/change-password validates current password and revokes OTHER sessions', async () => {
            const currentSession = await Session.create({
                userId: testUser._id,
                tokenHash: 'curr_hash',
                familyId: crypto.randomUUID(),
                expiresAt: new Date(Date.now() + 86400000)
            });
            const otherSession = await Session.create({
                userId: testUser._id,
                tokenHash: 'other_hash',
                familyId: crypto.randomUUID(),
                expiresAt: new Date(Date.now() + 86400000)
            });

            const token = generateAccessToken(testUser._id, currentSession._id);
            const newPassword = 'ChangedPassword999!';

            const res = await request(app)
                .post('/api/auth/change-password')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    currentPassword: initialPassword,
                    newPassword
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);

            // Current session remains active; other session is revoked
            const checkCurr = await Session.findById(currentSession._id);
            const checkOther = await Session.findById(otherSession._id);
            expect(checkCurr.revokedAt).toBeNull();
            expect(checkOther.revokedAt).not.toBeNull();
        });

        it('POST /auth/change-password rejects incorrect current password with 401', async () => {
            const session = await Session.create({
                userId: testUser._id,
                tokenHash: 'curr_hash2',
                familyId: crypto.randomUUID(),
                expiresAt: new Date(Date.now() + 86400000)
            });
            const token = generateAccessToken(testUser._id, session._id);

            const res = await request(app)
                .post('/api/auth/change-password')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    currentPassword: 'WrongPassword123!',
                    newPassword: 'BrandNewPassword123!'
                });

            expect(res.status).toBe(401);
            expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
        });
    });

    describe('Account Lockout', () => {
        it('locks account after 5 failed login attempts for 15 minutes, and unlocks on password reset', async () => {
            // 5 failed login attempts
            for (let i = 1; i <= 5; i++) {
                const failRes = await request(app)
                    .post('/api/auth/login')
                    .send({ email: userEmail, password: 'BadPassword123!' });

                expect(failRes.status).toBe(401);
            }

            // 6th attempt should return 429 ACCOUNT_LOCKED (even with correct password!)
            const lockedRes = await request(app)
                .post('/api/auth/login')
                .send({ email: userEmail, password: initialPassword });

            expect(lockedRes.status).toBe(429);
            expect(lockedRes.body.error.code).toBe('ACCOUNT_LOCKED');

            // Resetting password unlocks the account
            const rawToken = crypto.randomBytes(32).toString('hex');
            testUser.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
            testUser.resetPasswordExpire = new Date(Date.now() + 30 * 60 * 1000);
            await testUser.save();

            const resetRes = await request(app)
                .post(`/api/auth/reset-password/${rawToken}`)
                .send({ password: 'UnlockedPassword123!' });

            expect(resetRes.status).toBe(200);

            // Now login succeeds with the reset password!
            const unlockedLogin = await request(app)
                .post('/api/auth/login')
                .send({ email: userEmail, password: 'UnlockedPassword123!' });

            expect(unlockedLogin.status).toBe(200);
        });
    });
});
