const mongoose = require('mongoose');
const { connectDB, clearDB, closeDB, createOrg, createUser } = require('./helpers');
const { migrateTenancy } = require('../scripts/migrate-001-tenancy');
const Organization = require('../src/modules/organization/organization.model');
const Channel = require('../src/modules/communication/channels/channel.model');
const Message = require('../src/modules/communication/channels/message.model');
const Conversation = require('../src/modules/communication/dm/conversation.model');
const DirectMessage = require('../src/modules/communication/dm/directMessage.model');

describe('STEP 1: Tenancy Migration Script (scripts/migrate-001-tenancy.js)', () => {
    let orgA;
    let user1;
    let user2;
    let channelA;
    let validConv;
    let orphanMsgId;
    let orphanDmId;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        // Drop unique index to simulate pre-migration unindexed legacy database state
        await mongoose.connection.collection('organizations').dropIndex('nameLower_1').catch(() => {});

        // 1. Seed Organization without nameLower
        const orgRes = await mongoose.connection.collection('organizations').insertOne({
            name: 'Delta Org',
            createdAt: new Date(),
            updatedAt: new Date()
        });
        orgA = { _id: orgRes.insertedId, name: 'Delta Org' };

        // 2. Seed conflicting organizations sharing case-insensitive name
        await mongoose.connection.collection('organizations').insertMany([
            { name: 'Omega Tech', createdAt: new Date(), updatedAt: new Date() },
            { name: 'omega tech', createdAt: new Date(), updatedAt: new Date() }
        ]);

        // 3. Seed Users
        user1 = await createUser({
            name: 'User One',
            email: 'user1@test.com',
            orgId: orgA._id,
            role: 'ADMIN'
        });
        user2 = await createUser({
            name: 'User Two',
            email: 'user2@test.com',
            orgId: orgA._id,
            role: 'EMPLOYEE'
        });

        // 4. Seed Channel with orgId
        channelA = await Channel.create({
            name: 'announcements',
            orgId: orgA._id,
            createdBy: user1._id,
            members: [user1._id, user2._id]
        });

        // 5. Seed old-shape Messages WITHOUT orgId
        await mongoose.connection.collection('messages').insertMany([
            {
                channelId: channelA._id,
                senderId: user1._id,
                content: 'Message 1 without orgId',
                createdAt: new Date(),
                updatedAt: new Date()
            },
            {
                channelId: channelA._id,
                senderId: user2._id,
                content: 'Message 2 without orgId',
                createdAt: new Date(),
                updatedAt: new Date()
            }
        ]);

        // 6. Seed Orphan Message (channelId does not exist)
        const fakeChannelId = new mongoose.Types.ObjectId();
        const orphanMsg = await mongoose.connection.collection('messages').insertOne({
            channelId: fakeChannelId,
            senderId: user1._id,
            content: 'Orphan channel message',
            createdAt: new Date(),
            updatedAt: new Date()
        });
        orphanMsgId = orphanMsg.insertedId;

        // 7. Seed old-shape Conversation WITHOUT orgId
        const convRes = await mongoose.connection.collection('conversations').insertOne({
            participants: [user1._id, user2._id],
            createdAt: new Date(),
            updatedAt: new Date()
        });
        validConv = { _id: convRes.insertedId };

        // 8. Seed old-shape DirectMessages WITHOUT orgId
        await mongoose.connection.collection('directmessages').insertMany([
            {
                conversationId: validConv._id,
                senderId: user1._id,
                content: 'DM 1 without orgId',
                createdAt: new Date(),
                updatedAt: new Date()
            },
            {
                conversationId: validConv._id,
                senderId: user2._id,
                content: 'DM 2 without orgId',
                createdAt: new Date(),
                updatedAt: new Date()
            }
        ]);

        // 9. Seed Orphan DirectMessage (conversationId does not exist)
        const fakeConvId = new mongoose.Types.ObjectId();
        const orphanDm = await mongoose.connection.collection('directmessages').insertOne({
            conversationId: fakeConvId,
            senderId: user1._id,
            content: 'Orphan DM message',
            createdAt: new Date(),
            updatedAt: new Date()
        });
        orphanDmId = orphanDm.insertedId;
    });

    afterAll(async () => {
        await closeDB();
    });

    it('dry-run reports collisions and orphan records without writing mutations to the database', async () => {
        const stats = await migrateTenancy({ dryRun: true, quiet: true });

        expect(stats.dryRun).toBe(true);
        expect(stats.organizationsScanned).toBe(3);
        // Collisions identified
        expect(stats.orgNameConflicts).toHaveLength(1);
        expect(stats.orgNameConflicts[0].nameLower).toBe('omega tech');
        expect(stats.orgNameConflicts[0].count).toBe(2);

        // Messages & DMs scanned
        expect(stats.messagesScanned).toBe(3); // 2 valid + 1 orphan
        expect(stats.messagesMigrated).toBe(2);
        expect(stats.orphanMessages).toHaveLength(1);
        expect(stats.orphanMessages[0].messageId.toString()).toBe(orphanMsgId.toString());

        expect(stats.directMessagesScanned).toBe(3); // 2 valid + 1 orphan
        expect(stats.directMessagesMigrated).toBe(2);
        expect(stats.orphanDirectMessages).toHaveLength(1);
        expect(stats.orphanDirectMessages[0].dmId.toString()).toBe(orphanDmId.toString());

        expect(stats.conversationsScanned).toBe(1);
        expect(stats.conversationsMigrated).toBe(1);

        // Verify NO documents were actually mutated in DB
        const rawMsg = await mongoose.connection.collection('messages').findOne({ channelId: channelA._id });
        expect(rawMsg.orgId).toBeUndefined();

        const rawDm = await mongoose.connection.collection('directmessages').findOne({ conversationId: validConv._id });
        expect(rawDm.orgId).toBeUndefined();

        const rawConv = await mongoose.connection.collection('conversations').findOne({ _id: validConv._id });
        expect(rawConv.orgId).toBeUndefined();
    });

    it('applies migrations, backfills parent-derived orgId, sets nameLower, and is idempotent', async () => {
        // Resolve the collision first so migration can proceed to create index
        await mongoose.connection.collection('organizations').deleteOne({ name: 'omega tech' });

        // Run real migration
        const run1 = await migrateTenancy({ dryRun: false, quiet: true });
        expect(run1.dryRun).toBe(false);
        expect(run1.orgNameConflicts).toHaveLength(0);
        expect(run1.messagesMigrated).toBe(2);
        expect(run1.directMessagesMigrated).toBe(2);
        expect(run1.conversationsMigrated).toBe(1);

        // Verify DB documents were backfilled
        const msgs = await Message.find({ channelId: channelA._id });
        expect(msgs).toHaveLength(2);
        expect(msgs[0].orgId.toString()).toBe(orgA._id.toString());
        expect(msgs[1].orgId.toString()).toBe(orgA._id.toString());

        const conv = await Conversation.findById(validConv._id);
        expect(conv.orgId.toString()).toBe(orgA._id.toString());

        const dms = await DirectMessage.find({ conversationId: validConv._id });
        expect(dms).toHaveLength(2);
        expect(dms[0].orgId.toString()).toBe(orgA._id.toString());
        expect(dms[1].orgId.toString()).toBe(orgA._id.toString());

        const org = await Organization.findById(orgA._id);
        expect(org.nameLower).toBe('delta org');

        // Verify orphan records remain uncorrupted and reported
        const orphanDbMsg = await mongoose.connection.collection('messages').findOne({ _id: orphanMsgId });
        expect(orphanDbMsg.orgId).toBeUndefined();

        // Run second time (Idempotence check)
        const run2 = await migrateTenancy({ dryRun: false, quiet: true });
        expect(run2.organizationsMigrated).toBe(0);
        expect(run2.conversationsMigrated).toBe(0);
        expect(run2.directMessagesMigrated).toBe(0);
        expect(run2.messagesMigrated).toBe(0);
    });
});
