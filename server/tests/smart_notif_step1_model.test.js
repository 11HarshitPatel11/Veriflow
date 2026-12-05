process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers/db');
const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Notification = require('../src/modules/notification/notification.model');
const { migrateSmartNotifications } = require('../scripts/migrate-003-smart-notifications');

const signToken = (userId) => jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Smart Notifications STEP 1: Model, Preferences API & Migration 003', () => {
    let orgA;
    let orgB;
    let userA;
    let tokenA;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        orgA = await Organization.create({ name: 'Notif Org A', nameLower: 'notif org a', slug: 'notif-org-a' });
        orgB = await Organization.create({ name: 'Notif Org B', nameLower: 'notif org b', slug: 'notif-org-b' });
        userA = await User.create({
            name: 'Alice', email: 'alice@veriflow.test', password: 'Password123!',
            organizations: [{ orgId: orgA._id, role: 'ADMIN' }],
        });
        tokenA = signToken(userA._id);
    });

    afterAll(async () => {
        await closeDB();
    });

    test('GET and PATCH /api/notification-preferences support defaults, updates, Zod .strict(), and orgId scope', async () => {
        // Default creation on GET
        const getRes = await request(app)
            .get('/api/notification-preferences')
            .set('Authorization', `Bearer ${tokenA}`)
            .set('x-org-id', orgA._id.toString());
        expect(getRes.status).toBe(200);
        expect(getRes.body.data.preference).toMatchObject({
            quietHoursStart: 22,
            quietHoursEnd: 8,
            timezone: 'UTC',
            emailEnabled: true,
            batchWindowMinutes: 60,
        });

        // Foreign org -> 403
        const foreignRes = await request(app)
            .get('/api/notification-preferences')
            .set('Authorization', `Bearer ${tokenA}`)
            .set('x-org-id', orgB._id.toString());
        expect(foreignRes.status).toBe(403);

        // Unknown key rejected by Zod .strict()
        const badRes = await request(app)
            .patch('/api/notification-preferences')
            .set('Authorization', `Bearer ${tokenA}`)
            .set('x-org-id', orgA._id.toString())
            .send({ quietHoursStart: 23, unknownField: true });
        expect(badRes.status).toBe(400);

        // Valid PATCH
        const patchRes = await request(app)
            .patch('/api/notification-preferences')
            .set('Authorization', `Bearer ${tokenA}`)
            .set('x-org-id', orgA._id.toString())
            .send({
                quietHoursStart: 23,
                quietHoursEnd: 7,
                timezone: 'Asia/Kolkata',
                emailEnabled: false,
                batchWindowMinutes: 30,
                preferences: {
                    TASK_ASSIGNED: { priority: 'urgent', channel: 'both' },
                },
            });
        expect(patchRes.status).toBe(200);
        expect(patchRes.body.data.preference).toMatchObject({
            quietHoursStart: 23,
            quietHoursEnd: 7,
            timezone: 'Asia/Kolkata',
            emailEnabled: false,
            batchWindowMinutes: 30,
            preferences: {
                TASK_ASSIGNED: { priority: 'urgent', channel: 'both' },
            },
        });
    });

    test('migrate-003 backfills priority=normal and channel=in_app idempotently and supports dryRun', async () => {
        // Insert legacy notification without priority/channel via raw collection
        const inserted = await Notification.collection.insertOne({
            userId: userA._id,
            orgId: orgA._id,
            message: 'Legacy notification',
            type: 'INFO',
            isRead: false,
            createdAt: new Date('2026-12-01T00:00:00.000Z'),
            updatedAt: new Date('2026-12-01T00:00:00.000Z'),
        });

        const dry = await migrateSmartNotifications({ dryRun: true, quiet: true });
        expect(dry.migrated).toBe(1);

        const beforeApply = await Notification.collection.findOne({ _id: inserted.insertedId });
        expect(beforeApply.priority).toBeUndefined();

        const applied = await migrateSmartNotifications({ dryRun: false, quiet: true });
        expect(applied.migrated).toBe(1);

        const afterApply = await Notification.collection.findOne({ _id: inserted.insertedId });
        expect(afterApply.priority).toBe('normal');
        expect(afterApply.channel).toBe('in_app');
        expect(afterApply.deliveredAt).toBeInstanceOf(Date);

        // Second run is idempotent -> 0 migrated
        const second = await migrateSmartNotifications({ dryRun: false, quiet: true });
        expect(second.migrated).toBe(0);
    });
});
