const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const Invite = require('../src/modules/invite/invite.model');
const { sanitizeJobId, enqueueEmailJob } = require('../src/queues/email.queue');
const { connectDB, clearDB, closeDB, setupTestContext } = require('./helpers');

describe('Invite Link Generation, Token Rotation & BullMQ jobId Sanitization', () => {
    let originalFrontendUrl;

    beforeAll(async () => {
        originalFrontendUrl = process.env.FRONTEND_URL;
        process.env.FRONTEND_URL = 'https://veriflow.example.com';
        await connectDB();
    });

    afterAll(async () => {
        if (originalFrontendUrl === undefined) {
            delete process.env.FRONTEND_URL;
        } else {
            process.env.FRONTEND_URL = originalFrontendUrl;
        }
        await closeDB();
    });

    beforeEach(async () => {
        await clearDB();
    });

    it('returns usable inviteUrl on create, stores only SHA-256 hash, and rotates/invalidates old token on resend', async () => {
        const { org, adminToken: adminJwt } = await setupTestContext('invite');

        // 1. Create invite
        const createRes = await request(app)
            .post(`/api/orgs/${org._id}/invite`)
            .set('Authorization', `Bearer ${adminJwt}`)
            .set('x-org-id', org._id.toString())
            .send({ email: 'newbie@test.local', role: 'EMPLOYEE' });

        expect(createRes.status).toBe(201);
        const created = createRes.body.data;
        expect(created.inviteUrl).toMatch(/^https:\/\/veriflow\.example\.com\/join\?token=[a-f0-9]{64}$/);

        const rawToken1 = new URL(created.inviteUrl).searchParams.get('token');
        const expectedHash1 = crypto.createHash('sha256').update(rawToken1).digest('hex');

        const storedInvite1 = await Invite.findById(created._id).lean();
        expect(storedInvite1.token).toBe(expectedHash1);
        expect(storedInvite1.token).not.toBe(rawToken1);

        // Validate endpoint accepts the raw token from inviteUrl
        const validate1 = await request(app).get(`/api/invites/${rawToken1}/validate`);
        expect(validate1.status).toBe(200);
        expect(validate1.body.data.email).toBe('newbie@test.local');

        // 2. Resend invite -> rotates token
        const resendRes = await request(app)
            .post(`/api/invites/${created._id}/resend`)
            .set('Authorization', `Bearer ${adminJwt}`)
            .set('x-org-id', org._id.toString());

        expect(resendRes.status).toBe(200);
        const resent = resendRes.body.data;
        expect(resent.inviteUrl).toMatch(/^https:\/\/veriflow\.example\.com\/join\?token=[a-f0-9]{64}$/);

        const rawToken2 = new URL(resent.inviteUrl).searchParams.get('token');
        expect(rawToken2).not.toBe(rawToken1);

        const expectedHash2 = crypto.createHash('sha256').update(rawToken2).digest('hex');
        const storedInvite2 = await Invite.findById(created._id).lean();
        expect(storedInvite2.token).toBe(expectedHash2);
        expect(storedInvite2.token).not.toBe(rawToken2);

        // Old token must no longer work
        const validateOld = await request(app).get(`/api/invites/${rawToken1}/validate`);
        expect(validateOld.status).toBe(404);

        // New token must work
        const validateNew = await request(app).get(`/api/invites/${rawToken2}/validate`);
        expect(validateNew.status).toBe(200);
        expect(validateNew.body.data.email).toBe('newbie@test.local');
    });

    it('replaces ":" with "-" in BullMQ email queue jobIds when enqueuing with colon idempotency keys', async () => {
        expect(sanitizeJobId('email:user:123:2026-12-09')).toBe('email-user-123-2026-12-09');

        const added = [];
        const mockQueue = {
            add: async (name, data, opts) => {
                if (opts.jobId && opts.jobId.includes(':')) {
                    throw new Error('Custom Id cannot contain :');
                }
                added.push({ name, data, opts });
                return { id: opts.jobId };
            }
        };

        const job = await enqueueEmailJob(
            'sendEmail',
            { to: 'a@b.com', subject: 'Hi', html: '<p>Hi</p>' },
            { jobId: 'notif:org1:user2:12345' },
            mockQueue
        );

        expect(job.id).toBe('notif-org1-user2-12345');
        expect(added).toHaveLength(1);
        expect(added[0].opts.jobId).toBe('notif-org1-user2-12345');
        expect(added[0].opts.jobId).not.toContain(':');
    });
});
