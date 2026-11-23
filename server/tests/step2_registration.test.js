const request = require('supertest');
const app = require('../src/app');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const { connectDB, clearDB, closeDB, createOrg } = require('./helpers');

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

    it('returns 409 Organization name taken when registering with an existing org name (case-insensitive) and does NOT grant membership', async () => {
        // Create an existing organization
        const existingOrg = await Organization.create({
            name: 'Stark Industries',
            nameLower: 'stark industries'
        });

        // Attacker attempts to register with existing org name (mixed casing)
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Intruder',
                email: 'intruder@evil.com',
                password: 'Password123!',
                orgName: 'STARK INDUSTRIES'
            });

        expect(res.status).toBe(409);
        expect(res.body.message).toMatch(/Organization name taken/i);

        // Verify intruder was NOT added as a member of Stark Industries
        const userInDb = await User.findOne({ email: 'intruder@evil.com' });
        expect(userInDb).toBeNull();
    });

    it('ignores any role passed in req.body and always assigns ADMIN to creator of a new org', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Legit Founder',
                email: 'founder@newcorp.com',
                password: 'Password123!',
                orgName: 'NewCorp',
                role: 'EMPLOYEE' // Attempting to pass role
            });

        expect(res.status).toBe(201);
        expect(res.body.organizations).toHaveLength(1);
        expect(res.body.organizations[0].role).toBe('ADMIN');

        const user = await User.findOne({ email: 'founder@newcorp.com' });
        expect(user.organizations[0].role).toBe('ADMIN');
    });

    it('creates account without organizations if orgName is not provided, ignoring role parameter', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({
                name: 'Solo User',
                email: 'solo@solo.com',
                password: 'Password123!',
                role: 'ADMIN' // Trying to become admin without an org
            });

        expect(res.status).toBe(201);
        expect(res.body.organizations).toHaveLength(0);
    });
});
