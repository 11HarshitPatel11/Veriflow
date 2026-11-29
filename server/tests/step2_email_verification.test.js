const request = require('supertest');
const mongoose = require('mongoose');
const crypto = require('crypto');
const app = require('../src/app');
const User = require('../src/modules/auth/user.model');
const Organization = require('../src/modules/organization/organization.model');
const Invite = require('../src/modules/invite/invite.model');
const { connectDB, clearDB, closeDB, createOrg } = require('./helpers');
const { generateAccessToken } = require('../src/modules/auth/token.service');
const Session = require('../src/modules/auth/session.model');
const { _getTestEmailQueue, _clearTestEmailQueue } = require('../src/services/email.service');

describe('STEP 2: Email Verification & Migration', () => {
    let verifiedUser;
    let unverifiedUser;
    let testOrg;
    let verifiedToken;
    let unverifiedToken;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        _clearTestEmailQueue();

        testOrg = await createOrg('Verification Test Org');

        verifiedUser = await User.create({
            name: 'Verified Admin',
            email: 'verified@orbit.local',
            password: 'Password123!',
            emailVerifiedAt: new Date(),
            organizations: [{ orgId: testOrg._id, role: 'ADMIN' }]
        });

        const vSession = await Session.create({
            userId: verifiedUser._id,
            tokenHash: 'v_hash',
            familyId: crypto.randomUUID(),
            expiresAt: new Date(Date.now() + 86400000)
        });
        verifiedToken = generateAccessToken(verifiedUser._id, vSession._id);

        unverifiedUser = await User.create({
            name: 'Unverified User',
            email: 'unverified@orbit.local',
            password: 'Password123!',
            emailVerifiedAt: null,
            organizations: [{ orgId: testOrg._id, role: 'ADMIN' }]
        });

        const uSession = await Session.create({
            userId: unverifiedUser._id,
            tokenHash: 'u_hash',
            familyId: crypto.randomUUID(),
            expiresAt: new Date(Date.now() + 86400000)
        });
        unverifiedToken = generateAccessToken(unverifiedUser._id, uSession._id);
    });

    afterAll(async () => {
        await closeDB();
    });

    it('registration creates user with emailVerifiedAt = null, dispatches token via email queue, and sets hash in DB', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'New Registered',
                email: 'newuser@orbit.local',
                password: 'Password123!'
            });

        expect(res.status).toBe(201);
        expect(res.body.emailVerifiedAt).toBeNull();

        // Verification token was dispatched via email queue
        const emailQueue = _getTestEmailQueue();
        const emailItem = emailQueue.find(e => e.to === 'newuser@orbit.local');
        expect(emailItem).toBeDefined();

        const match = emailItem.html.match(/token=([a-f0-9]+)/);
        expect(match).toBeTruthy();
        const rawToken = match[1];

        // Raw token is NEVER stored in database plaintext - only SHA-256 hash
        const user = await User.findById(res.body._id).select('+emailVerificationToken +emailVerificationExpires');
        expect(user.emailVerifiedAt).toBeNull();
        const expectedHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        expect(user.emailVerificationToken).toBe(expectedHash);
        expect(user.emailVerificationExpires).toBeDefined();
        expect(user.emailVerificationExpires.getTime()).toBeGreaterThan(Date.now());
    });

    it('POST /auth/verify-email successfully verifies account using the token read from email log/queue', async () => {
        // Register user
        const regRes = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Verifiable User',
                email: 'verifiable@orbit.local',
                password: 'Password123!'
            });
        expect(regRes.status).toBe(201);

        // Read token from email queue
        const emailQueue = _getTestEmailQueue();
        const emailItem = emailQueue.find(e => e.to === 'verifiable@orbit.local');
        expect(emailItem).toBeDefined();
        const rawToken = emailItem.html.match(/token=([a-f0-9]+)/)[1];

        // Verify account via endpoint
        const res = await request(app)
            .post('/api/auth/verify-email')
            .send({ token: rawToken });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);

        const updated = await User.findById(regRes.body._id);
        expect(updated.emailVerifiedAt).not.toBeNull();
        expect(updated.emailVerificationToken).toBeUndefined();
    });

    it('POST /auth/verify-email rejects expired or invalid tokens with 400', async () => {
        // Register user to generate a real token
        const regRes = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Expired Target',
                email: 'expired@orbit.local',
                password: 'Password123!'
            });
        expect(regRes.status).toBe(201);

        const emailQueue = _getTestEmailQueue();
        const emailItem = emailQueue.find(e => e.to === 'expired@orbit.local');
        const rawToken = emailItem.html.match(/token=([a-f0-9]+)/)[1];

        // Expire the token in DB
        await User.findByIdAndUpdate(regRes.body._id, {
            emailVerificationExpires: new Date(Date.now() - 1000)
        });

        const res = await request(app)
            .post('/api/auth/verify-email')
            .send({ token: rawToken });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('INVALID_OR_EXPIRED_VERIFICATION_TOKEN');

        // Invalid fake token is also rejected
        const fakeRes = await request(app)
            .post('/api/auth/verify-email')
            .send({ token: 'completely_bogus_token_12345' });

        expect(fakeRes.status).toBe(400);
        expect(fakeRes.body.error.code).toBe('INVALID_OR_EXPIRED_VERIFICATION_TOKEN');
    });

    it('POST /auth/resend-verification returns generic 200 response and updates token', async () => {
        const res = await request(app)
            .post('/api/auth/resend-verification')
            .send({ email: unverifiedUser.email });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);

        // Token was dispatched to email queue
        const emailQueue = _getTestEmailQueue();
        const emailItem = emailQueue.find(e => e.to === unverifiedUser.email);
        expect(emailItem).toBeDefined();

        // Unknown email also returns 200 (prevents user enumeration)
        const unknownRes = await request(app)
            .post('/api/auth/resend-verification')
            .send({ email: 'nonexistent@orbit.local' });

        expect(unknownRes.status).toBe(200);
        expect(unknownRes.body.success).toBe(true);
    });

    it('unverified user CAN login but gets 403 EMAIL_NOT_VERIFIED when sending invites', async () => {
        // Can login:
        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: unverifiedUser.email, password: 'Password123!' });

        expect(loginRes.status).toBe(200);

        // Cannot send invite:
        const inviteRes = await request(app)
            .post('/api/invites')
            .set('Authorization', `Bearer ${unverifiedToken}`)
            .set('x-org-id', testOrg._id.toString())
            .send({
                email: 'invited@orbit.local',
                role: 'MEMBER'
            });

        expect(inviteRes.status).toBe(403);
        expect(inviteRes.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    });

    it('unverified user gets 403 EMAIL_NOT_VERIFIED when accepting invites', async () => {
        const invite = await Invite.create({
            email: unverifiedUser.email,
            orgId: testOrg._id,
            role: 'MEMBER',
            token: 'test_invite_token_123',
            invitedBy: verifiedUser._id,
            expiresAt: new Date(Date.now() + 86400000)
        });

        const acceptRes = await request(app)
            .post(`/api/invites/${invite.token}/accept`)
            .set('Authorization', `Bearer ${unverifiedToken}`)
            .set('x-org-id', testOrg._id.toString());

        expect(acceptRes.status).toBe(403);
        expect(acceptRes.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    });

    it('dummy token returned by registering an existing email is rejected by protect (401) and by /auth/refresh', async () => {
        // 1. Attempt to register with an existing user's email
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Imposter User',
                email: verifiedUser.email,
                password: 'DifferentPassword123!'
            });

        // Anti-enumeration returns identical 201 response with dummy token
        expect(res.status).toBe(201);
        expect(res.body).toHaveProperty('token');
        const dummyToken = res.body.token;

        // 2. protect middleware must reject the dummy token with 401
        const protectRes = await request(app)
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${dummyToken}`);

        expect(protectRes.status).toBe(401);
        expect(protectRes.body.error.code).toBe('UNAUTHORIZED');

        // Another protected route also rejects with 401
        const sessionsRes = await request(app)
            .get('/api/auth/sessions')
            .set('Authorization', `Bearer ${dummyToken}`);

        expect(sessionsRes.status).toBe(401);
        expect(sessionsRes.body.error.code).toBe('UNAUTHORIZED');

        // 3. /auth/refresh must reject the dummy token
        const refreshWithHeaderRes = await request(app)
            .post('/api/auth/refresh')
            .set('Authorization', `Bearer ${dummyToken}`)
            .set('X-Requested-With', 'XMLHttpRequest');

        expect(refreshWithHeaderRes.status).toBe(401);

        // Refresh with cookie set to dummy token must also be rejected
        const refreshWithCookieRes = await request(app)
            .post('/api/auth/refresh')
            .set('Cookie', [`veriflow_refresh_token=${dummyToken}`])
            .set('X-Requested-With', 'XMLHttpRequest');

        expect(refreshWithCookieRes.status).toBe(401);

        // Also rejected when presenting dummy token under legacy cookie name
        const refreshWithLegacyCookieRes = await request(app)
            .post('/api/auth/refresh')
            .set('Cookie', [`orbit_refresh_token=${dummyToken}`])
            .set('X-Requested-With', 'XMLHttpRequest');

        expect(refreshWithLegacyCookieRes.status).toBe(401);
    });

    it('migrate-002: dry-run reports planned backfill, real run updates users, and second run is idempotent', async () => {
        const { migrateEmailVerification } = require('../scripts/migrate-002-email-verification');

        // Create 2 unverified legacy users
        await User.create([
            { name: 'Legacy 1', email: 'legacy1@orbit.local', password: 'Password123!', emailVerifiedAt: null },
            { name: 'Legacy 2', email: 'legacy2@orbit.local', password: 'Password123!', emailVerifiedAt: null }
        ]);

        // 1. Dry run
        const dryStats = await migrateEmailVerification({ dryRun: true, quiet: true });
        expect(dryStats.usersMigrated).toBeGreaterThanOrEqual(2);

        // Verify no changes were committed
        const stillUnverified = await User.countDocuments({ emailVerifiedAt: null });
        expect(stillUnverified).toBeGreaterThanOrEqual(2);

        // 2. Real run
        const realStats = await migrateEmailVerification({ dryRun: false, quiet: true });
        expect(realStats.usersMigrated).toBeGreaterThanOrEqual(2);

        const unverifiedAfter = await User.countDocuments({ emailVerifiedAt: null });
        expect(unverifiedAfter).toBe(0);

        // 3. Second run (idempotency)
        const secondStats = await migrateEmailVerification({ dryRun: false, quiet: true });
        expect(secondStats.usersMigrated).toBe(0);
    });
});
