const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/modules/auth/user.model');
const Organization = require('../src/modules/organization/organization.model');
const Invite = require('../src/modules/invite/invite.model');
const AuditLog = require('../src/modules/audit/audit.model');
const { logSecurityEvent } = require('../src/modules/audit/audit.service');
const { redactTokens } = require('../src/services/email.service');
const { connectDB, clearDB, closeDB } = require('./helpers');
const { initSocket, getIo } = require('../src/socket');
const http = require('http');
const ioClient = require('socket.io-client');

describe('STEP 3: Specific Security & Edge Case Checks', () => {
    let testUser;
    let testOrg;
    let userToken;
    let serverInstance;
    let socketPort;

    beforeAll(async () => {
        await connectDB();
        // Start an HTTP server instance with socket.io for socket-specific checks
        serverInstance = http.createServer(app);
        initSocket(serverInstance);
        await new Promise((resolve) => {
            serverInstance.listen(0, () => {
                socketPort = serverInstance.address().port;
                resolve();
            });
        });
    });

    afterAll(async () => {
        if (serverInstance) {
            await new Promise((resolve) => serverInstance.close(resolve));
        }
        await closeDB();
    });

    beforeEach(async () => {
        await clearDB();

        testOrg = await Organization.create({
            name: 'Specific Checks Org',
            slug: 'specific-checks-org'
        });

        testUser = await User.create({
            name: 'Check User',
            email: 'check_user@orbit.local',
            password: 'Password123!',
            emailVerifiedAt: new Date(),
            organizations: [
                { orgId: testOrg._id, role: 'ADMIN' }
            ]
        });

        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({
                email: 'check_user@orbit.local',
                password: 'Password123!'
            });

        userToken = loginRes.body.token;
    });

    describe('3b: Anti-Enumeration Registration', () => {
        it('returns identical 201 response and does NOT mutate existing user or leak existence', async () => {
            const originalUser = await User.findById(testUser._id);
            const originalPasswordHash = originalUser.password;

            const res = await request(app)
                .post('/api/auth/register')
                .send({
                    name: 'Attacker Name',
                    email: 'check_user@orbit.local',
                    password: 'AttackerPassword123!'
                });

            // Must return 201 Created (matching a successful register)
            expect(res.status).toBe(201);
            expect(res.body).toHaveProperty('_id');
            expect(res.body).toHaveProperty('name', 'Attacker Name');
            expect(res.body).toHaveProperty('email', 'check_user@orbit.local');
            expect(res.body).toHaveProperty('emailVerifiedAt', null);
            expect(res.body).toHaveProperty('organizations');
            expect(res.body).toHaveProperty('token');

            // Existing user must NOT be mutated
            const afterUser = await User.findById(testUser._id);
            expect(afterUser.password).toBe(originalPasswordHash);
            expect(afterUser.name).toBe('Check User');

            // Audit log must record the attempt
            const auditEvent = await AuditLog.findOne({
                action: 'REGISTRATION_ATTEMPT_EXISTING_EMAIL',
                'details.email': 'check_user@orbit.local'
            });
            expect(auditEvent).toBeTruthy();
        });
    });

    describe('3c: Sensitive Token Redaction', () => {
        it('never leaks verification, reset, or invite tokens in audit logs or email bodies', async () => {
            const rawToken = 'raw_super_secret_token_abcdef123456';
            const emailHtml = `<a href="https://app.veriflow.local/verify?token=${rawToken}">Click here</a>`;

            const redactedHtml = redactTokens(emailHtml);
            expect(redactedHtml).not.toContain(rawToken);
            expect(redactedHtml).toContain('[REDACTED]');

            // Test audit log redaction
            await logSecurityEvent({
                action: 'AUTH_TEST_EVENT',
                entityType: 'AUTH',
                actorId: testUser._id,
                details: {
                    token: rawToken,
                    rawVerificationToken: rawToken,
                    resetToken: rawToken,
                    password: 'SuperSecretPassword!',
                    normalField: 'safeValue'
                }
            });

            const loggedEvent = await AuditLog.findOne({ action: 'AUTH_TEST_EVENT' });
            expect(loggedEvent).toBeTruthy();
            expect(loggedEvent.details.token).toBe('[REDACTED]');
            expect(loggedEvent.details.password).toBe('[REDACTED]');
            expect(loggedEvent.details.normalField).toBe('safeValue');
        });
    });

    describe('3d: Org Departure & Socket / API Eviction', () => {
        it('immediately revokes API access via tenantGuard and evicts socket from org room when leaving org', async () => {
            // Create a second admin so leaving does not violate the last-admin guard
            await User.create({
                name: 'Second Admin',
                email: 'second_admin@orbit.local',
                password: 'Password123!',
                emailVerifiedAt: new Date(),
                organizations: [{ orgId: testOrg._id, role: 'ADMIN' }]
            });

            // Connect client to socket
            const clientSocket = ioClient(`http://localhost:${socketPort}`, {
                auth: { token: userToken },
                transports: ['websocket']
            });

            await new Promise((resolve) => clientSocket.on('connect', resolve));

            // Verify API access before leaving
            const beforeApiRes = await request(app)
                .get('/api/auth/users')
                .set('Authorization', `Bearer ${userToken}`)
                .set('x-org-id', testOrg._id.toString());
            expect(beforeApiRes.status).toBe(200);

            // Leave the organization
            const leaveRes = await request(app)
                .post(`/api/organizations/${testOrg._id}/leave`)
                .set('Authorization', `Bearer ${userToken}`);
            expect(leaveRes.status).toBe(200);

            // Immediate API access recheck: tenantGuard must return 403 FORBIDDEN
            const afterApiRes = await request(app)
                .get('/api/auth/users')
                .set('Authorization', `Bearer ${userToken}`)
                .set('x-org-id', testOrg._id.toString());
            expect(afterApiRes.status).toBe(403);
            expect(afterApiRes.body.error.code).toBe('FORBIDDEN');

            // Socket room eviction check: verify socket is no longer in org room
            const io = getIo();
            const orgRoom = io.sockets.adapter.rooms.get(`org_${testOrg._id.toString()}`);
            const isUserInOrgRoom = orgRoom ? orgRoom.has(clientSocket.id) : false;
            expect(isUserInOrgRoom).toBe(false);

            clientSocket.disconnect();
        });
    });

    describe('3e: Invite Acceptance Edge Cases', () => {
        it('rejects token for another email with 400', async () => {
            const invite = await Invite.create({
                orgId: testOrg._id,
                email: 'different_email@orbit.local',
                role: 'MEMBER',
                token: 'sha256_mock_token_different_email',
                invitedBy: testUser._id,
                expiresAt: new Date(Date.now() + 86400000)
            });

            const res = await request(app)
                .post(`/api/invites/${invite.token}/accept`)
                .set('Authorization', `Bearer ${userToken}`)
                .set('x-org-id', testOrg._id.toString());

            expect(res.status).toBe(400);
            expect(res.body.message).toContain('different email address');
        });

        it('rejects expired invite tokens with 400', async () => {
            const expiredInvite = await Invite.create({
                orgId: testOrg._id,
                email: testUser.email,
                role: 'MEMBER',
                token: 'sha256_mock_expired_token',
                invitedBy: testUser._id,
                expiresAt: new Date(Date.now() - 10000), // Expired in past
                status: 'pending'
            });

            const res = await request(app)
                .post(`/api/invites/${expiredInvite.token}/accept`)
                .set('Authorization', `Bearer ${userToken}`)
                .set('x-org-id', testOrg._id.toString());

            expect(res.status).toBe(400);
            expect(res.body.message).toContain('expired');
        });

        it('rejects reused / non-pending tokens with 400', async () => {
            const alreadyAcceptedInvite = await Invite.create({
                orgId: testOrg._id,
                email: testUser.email,
                role: 'MEMBER',
                token: 'sha256_mock_already_used_token',
                invitedBy: testUser._id,
                expiresAt: new Date(Date.now() + 86400000),
                status: 'accepted'
            });

            const res = await request(app)
                .post(`/api/invites/${alreadyAcceptedInvite.token}/accept`)
                .set('Authorization', `Bearer ${userToken}`)
                .set('x-org-id', testOrg._id.toString());

            expect(res.status).toBe(400);
            expect(res.body.message).toContain('Invalid or expired invite token');
        });
    });
});
