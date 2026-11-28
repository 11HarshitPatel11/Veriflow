const request = require('supertest');
const app = require('../src/app');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const { connectDB, clearDB, closeDB } = require('./helpers');
const { generateAccessToken } = require('../src/modules/auth/token.service');
const Session = require('../src/modules/auth/session.model');

describe('STEP 2: Registration Privilege Escalation Prevention', () => {
    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
    });

    afterAll(async () => {
        await closeDB();
    });

    it('rejects registration with orgName with 400 (orgName removed from register API)', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Intruder',
                email: 'intruder@evil.com',
                password: 'Password123!',
                orgName: 'STARK INDUSTRIES'
            });

        expect(res.status).toBe(400);

        // Verify intruder was NOT created
        const userInDb = await User.findOne({ email: 'intruder@evil.com' });
        expect(userInDb).toBeNull();
    });

    it('creates account without organizations on registration', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Solo User',
                email: 'solo@solo.com',
                password: 'Password123!'
            });

        expect(res.status).toBe(201);
        expect(res.body.organizations).toHaveLength(0);
    });

    it('returns 409 when creating workspace with existing name (case-insensitive) and creator is always assigned ADMIN', async () => {
        // Create an existing organization
        await Organization.create({
            name: 'Stark Industries',
            nameLower: 'stark industries',
            slug: 'stark-industries'
        });

        // Create verified user
        const founder = await User.create({
            name: 'Legit Founder',
            email: 'founder@newcorp.com',
            password: 'Password123!',
            emailVerifiedAt: new Date(),
            organizations: []
        });

        const session = await Session.create({
            userId: founder._id,
            tokenHash: 'h_reg_test',
            familyId: 'fam_1',
            expiresAt: new Date(Date.now() + 86400000)
        });
        const token = generateAccessToken(founder._id, session._id);

        // Attacker attempts to create workspace with existing name (mixed casing)
        const dupRes = await request(app)
            .post('/api/organizations')
            .set('Authorization', `Bearer ${token}`)
            .send({
                name: 'STARK INDUSTRIES',
                slug: 'different-slug'
            });

        expect(dupRes.status).toBe(409);

        // Create new unique workspace -> always assigns ADMIN to creator
        const createRes = await request(app)
            .post('/api/organizations')
            .set('Authorization', `Bearer ${token}`)
            .send({
                name: 'NewCorp Technologies',
                slug: 'newcorp-tech'
            });

        expect(createRes.status).toBe(201);
        expect(createRes.body.role).toBe('ADMIN');

        const userInDb = await User.findById(founder._id);
        expect(userInDb.organizations[0].role).toBe('ADMIN');
    });
});
