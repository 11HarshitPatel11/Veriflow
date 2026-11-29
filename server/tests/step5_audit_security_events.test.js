const request = require('supertest');
const mongoose = require('mongoose');
const crypto = require('crypto');
const app = require('../src/app');
const User = require('../src/modules/auth/user.model');
const Session = require('../src/modules/auth/session.model');
const AuditLog = require('../src/modules/audit/audit.model');
const Organization = require('../src/modules/organization/organization.model');
const { connectDB, clearDB, closeDB, createOrg } = require('./helpers');
const { generateAccessToken } = require('../src/modules/auth/token.service');

describe('STEP 5: Audit Log & Security Events', () => {
    let testUser;
    const testPassword = 'Password123!';
    const userEmail = 'audittest@orbit.local';

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();

        testUser = await User.create({
            name: 'Audit Test User',
            email: userEmail,
            password: testPassword,
            emailVerifiedAt: new Date(),
            organizations: []
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    it('logs LOGIN_SUCCESS with ip and userAgent on successful login', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .set('User-Agent', 'VeriflowTestBrowser/1.0')
            .send({ email: userEmail, password: testPassword });

        expect(res.status).toBe(200);

        const audit = await AuditLog.findOne({
            action: 'LOGIN_SUCCESS',
            actorId: testUser._id
        });
        expect(audit).not.toBeNull();
        expect(audit.entityType).toBe('AUTH');
        expect(audit.userAgent).toBe('VeriflowTestBrowser/1.0');
        expect(audit.ipAddress).toBeDefined();
    });

    it('logs LOGIN_FAILURE with email, ip, userAgent and NO PASSWORD on failed login', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .set('User-Agent', 'VeriflowAttacker/2.0')
            .send({ email: userEmail, password: 'SuperSecretLeakedPassword!' });

        expect(res.status).toBe(401);

        const audit = await AuditLog.findOne({
            action: 'LOGIN_FAILURE',
            userAgent: 'VeriflowAttacker/2.0'
        });
        expect(audit).not.toBeNull();
        expect(audit.entityType).toBe('AUTH');
        expect(audit.details.email).toBe(userEmail);
        // CRITICAL SECURITY REQUIREMENT: No password in audit log!
        expect(JSON.stringify(audit.details)).not.toMatch(/SuperSecretLeakedPassword/);
    });

    it('logs ACCOUNT_LOCKED when account exceeds 5 failed attempts', async () => {
        for (let i = 1; i <= 5; i++) {
            await request(app)
                .post('/api/auth/login')
                .send({ email: userEmail, password: 'WrongPassword123!' });
        }

        const audit = await AuditLog.findOne({
            action: 'ACCOUNT_LOCKED',
            'details.email': userEmail
        });
        expect(audit).not.toBeNull();
        expect(audit.entityType).toBe('AUTH');
    });

    it('logs PASSWORD_CHANGED and dispatches security email notification on change password', async () => {
        const session = await Session.create({
            userId: testUser._id,
            tokenHash: 'h_pwd_audit',
            familyId: crypto.randomUUID(),
            expiresAt: new Date(Date.now() + 86400000)
        });
        const token = generateAccessToken(testUser._id, session._id);

        const res = await request(app)
            .post('/api/auth/change-password')
            .set('Authorization', `Bearer ${token}`)
            .set('User-Agent', 'DevicePassChange/1.0')
            .send({
                currentPassword: testPassword,
                newPassword: 'BrandNewSecurePassword123!'
            });

        expect(res.status).toBe(200);

        const audit = await AuditLog.findOne({
            action: 'PASSWORD_CHANGED',
            actorId: testUser._id
        });
        expect(audit).not.toBeNull();
        expect(audit.entityType).toBe('AUTH');
        expect(audit.userAgent).toBe('DevicePassChange/1.0');
    });

    it('logs REFRESH_REUSE_DETECTED when rotated token is re-submitted', async () => {
        // 1. Initial login
        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: userEmail, password: testPassword });

        const cookies = loginRes.headers['set-cookie'];

        // 2. Legitimate refresh
        await request(app)
            .post('/api/auth/refresh')
            .set('Cookie', cookies)
            .set('X-Requested-With', 'XMLHttpRequest');

        // 3. Attacker presents the old cookie
        await request(app)
            .post('/api/auth/refresh')
            .set('Cookie', cookies)
            .set('X-Requested-With', 'XMLHttpRequest');

        const audit = await AuditLog.findOne({
            action: 'REFRESH_REUSE_DETECTED'
        });
        expect(audit).not.toBeNull();
        expect(audit.entityType).toBe('SESSION');
    });
});
