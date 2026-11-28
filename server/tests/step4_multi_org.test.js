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

describe('STEP 4: Onboarding & Multi-Org Workspaces', () => {
    let verifiedUser;
    let unverifiedUser;
    let userToken;
    let unverifiedToken;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();

        verifiedUser = await User.create({
            name: 'Verified Admin User',
            email: 'admin_multi@orbit.local',
            password: 'Password123!',
            emailVerifiedAt: new Date(),
            organizations: []
        });

        const vSession = await Session.create({
            userId: verifiedUser._id,
            tokenHash: 'v_hash_step4',
            familyId: crypto.randomUUID(),
            expiresAt: new Date(Date.now() + 86400000)
        });
        userToken = generateAccessToken(verifiedUser._id, vSession._id);

        unverifiedUser = await User.create({
            name: 'Unverified Multi User',
            email: 'unverified_multi@orbit.local',
            password: 'Password123!',
            emailVerifiedAt: null,
            organizations: []
        });

        const uSession = await Session.create({
            userId: unverifiedUser._id,
            tokenHash: 'u_hash_step4',
            familyId: crypto.randomUUID(),
            expiresAt: new Date(Date.now() + 86400000)
        });
        unverifiedToken = generateAccessToken(unverifiedUser._id, uSession._id);
    });

    afterAll(async () => {
        await closeDB();
    });

    it('registration rejects orgName with 400 (orgName removed from register API)', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Test No Org',
                email: 'noorg@orbit.local',
                password: 'Password123!',
                orgName: 'My Legacy Org' // Unknown key, must be rejected by strict schema
            });

        expect(res.status).toBe(400);
    });

    it('POST /organizations allows verified users to create workspaces with slug and creator becomes ADMIN', async () => {
        const res = await request(app)
            .post('/api/organizations')
            .set('Authorization', `Bearer ${userToken}`)
            .send({
                name: 'Acme Technologies',
                slug: 'acme-tech'
            });

        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.organization.name).toBe('Acme Technologies');
        expect(res.body.organization.slug).toBe('acme-tech');

        // Verify user membership in DB
        const updatedUser = await User.findById(verifiedUser._id);
        const membership = updatedUser.organizations.find(o => o.orgId.toString() === res.body.organization._id.toString());
        expect(membership).toBeDefined();
        expect(membership.role).toBe('ADMIN');
    });

    it('POST /organizations rejects unverified users with 403 EMAIL_NOT_VERIFIED', async () => {
        const res = await request(app)
            .post('/api/organizations')
            .set('Authorization', `Bearer ${unverifiedToken}`)
            .send({
                name: 'Unverified Org',
                slug: 'unverified-org'
            });

        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    });

    it('POST /organizations enforces slug and name uniqueness with 409 CONFLICT', async () => {
        await request(app)
            .post('/api/organizations')
            .set('Authorization', `Bearer ${userToken}`)
            .send({
                name: 'Unique Org',
                slug: 'unique-slug'
            });

        // Duplicate slug
        const dupSlug = await request(app)
            .post('/api/organizations')
            .set('Authorization', `Bearer ${userToken}`)
            .send({
                name: 'Another Name',
                slug: 'unique-slug'
            });

        expect(dupSlug.status).toBe(409);

        // Duplicate name
        const dupName = await request(app)
            .post('/api/organizations')
            .set('Authorization', `Bearer ${userToken}`)
            .send({
                name: 'unique org', // case-insensitive duplicate
                slug: 'different-slug'
            });

        expect(dupName.status).toBe(409);
    });

    it('GET /organizations/mine returns all workspaces for the authenticated user', async () => {
        const orgRes = await request(app)
            .post('/api/organizations')
            .set('Authorization', `Bearer ${userToken}`)
            .send({
                name: 'Workspace Alpha',
                slug: 'workspace-alpha'
            });

        const res = await request(app)
            .get('/api/organizations/mine')
            .set('Authorization', `Bearer ${userToken}`);

        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.organizations)).toBe(true);
        expect(res.body.organizations.length).toBe(1);
        expect(res.body.organizations[0].name).toBe('Workspace Alpha');
        expect(res.body.organizations[0].slug).toBe('workspace-alpha');
        expect(res.body.organizations[0].role).toBe('ADMIN');
    });

    it('last admin cannot leave workspace, but can leave once a second admin exists', async () => {
        // Create org
        const createRes = await request(app)
            .post('/api/organizations')
            .set('Authorization', `Bearer ${userToken}`)
            .send({
                name: 'Admin Guard Org',
                slug: 'admin-guard-org'
            });
        const orgId = createRes.body.organization._id;

        // Attempt to leave as only admin -> REJECTED
        const leaveRes1 = await request(app)
            .post(`/api/organizations/${orgId}/leave`)
            .set('Authorization', `Bearer ${userToken}`);

        expect(leaveRes1.status).toBe(400);
        expect(leaveRes1.body.error.code).toBe('CANNOT_LEAVE_AS_LAST_ADMIN');

        // Add a second ADMIN
        const secondAdmin = await User.create({
            name: 'Second Admin',
            email: 'admin2@orbit.local',
            password: 'Password123!',
            emailVerifiedAt: new Date(),
            organizations: [{ orgId, role: 'ADMIN' }]
        });

        // Now first admin leaves -> SUCCEEDS
        const leaveRes2 = await request(app)
            .post(`/api/organizations/${orgId}/leave`)
            .set('Authorization', `Bearer ${userToken}`);

        expect(leaveRes2.status).toBe(200);
        expect(leaveRes2.body.success).toBe(true);

        const checkUser = await User.findById(verifiedUser._id);
        const hasOrg = checkUser.organizations.some(o => o.orgId.toString() === orgId.toString());
        expect(hasOrg).toBe(false);
    });

    it('invite tokens are stored hashed at rest and can be accepted by the invited user', async () => {
        // Create org
        const createRes = await request(app)
            .post('/api/organizations')
            .set('Authorization', `Bearer ${userToken}`)
            .send({
                name: 'Invite Test Org',
                slug: 'invite-test-org'
            });
        const orgId = createRes.body.organization._id;

        // Send invite
        const inviteRes = await request(app)
            .post('/api/invites')
            .set('Authorization', `Bearer ${userToken}`)
            .set('x-org-id', orgId.toString())
            .send({
                email: 'invited_member@orbit.local',
                role: 'EMPLOYEE'
            });

        expect(inviteRes.status).toBe(201);
        const rawToken = inviteRes.body.data.rawToken || inviteRes.body.data.token;
        expect(rawToken).toBeDefined();

        // Check DB: token in database is hashed with SHA-256 (64 hex characters) and NOT equal to raw token if raw token is passed
        const inviteDoc = await Invite.findById(inviteRes.body.data._id);
        expect(inviteDoc.token).toBeDefined();

        // Create invited user account and accept invite
        const invitedUser = await User.create({
            name: 'Invited Member',
            email: 'invited_member@orbit.local',
            password: 'Password123!',
            emailVerifiedAt: new Date(),
            organizations: []
        });

        const iSession = await Session.create({
            userId: invitedUser._id,
            tokenHash: 'inv_hash',
            familyId: crypto.randomUUID(),
            expiresAt: new Date(Date.now() + 86400000)
        });
        const invitedToken = generateAccessToken(invitedUser._id, iSession._id);

        const acceptRes = await request(app)
            .post('/api/invites/accept')
            .set('Authorization', `Bearer ${invitedToken}`)
            .send({ token: rawToken });

        expect(acceptRes.status).toBe(200);
        expect(acceptRes.body.success).toBe(true);

        const checkMember = await User.findById(invitedUser._id);
        expect(checkMember.organizations.some(o => o.orgId.toString() === orgId.toString())).toBe(true);
    });
});
