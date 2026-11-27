const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

(async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const db = mongoose.connection.db;

        const org = await db.collection('organizations').findOne({});
        if (!org) {
            console.error('No organization found in database!');
            process.exit(1);
        }

        const users = await db.collection('users').find({}).limit(2).toArray();
        if (users.length < 2) {
            console.error('Need at least 2 users in database!');
            process.exit(1);
        }

        const userA = users[0];
        const userB = users[1];

        // 1. Ensure 2 channels
        let channel1 = await db.collection('channels').findOne({ name: 'general' });
        if (!channel1) {
            const res = await db.collection('channels').insertOne({
                orgId: org._id,
                name: 'general',
                description: 'General discussion',
                type: 'public',
                createdBy: userA._id,
                members: [userA._id, userB._id],
                createdAt: new Date(),
                updatedAt: new Date()
            });
            channel1 = { _id: res.insertedId };
        }

        let channel2 = await db.collection('channels').findOne({ name: 'engineering' });
        if (!channel2) {
            const res = await db.collection('channels').insertOne({
                orgId: org._id,
                name: 'engineering',
                description: 'Engineering coordination',
                type: 'public',
                createdBy: userA._id,
                members: [userA._id, userB._id],
                createdAt: new Date(),
                updatedAt: new Date()
            });
            channel2 = { _id: res.insertedId };
        }

        // 2. Ensure at least 5 messages in total across channels (created WITHOUT orgId to test migration)
        const currentMsgCount = await db.collection('messages').countDocuments();
        const needed = Math.max(0, 5 - currentMsgCount);

        for (let i = 0; i < needed; i++) {
            const targetChannel = i % 2 === 0 ? channel1._id : channel2._id;
            await db.collection('messages').insertOne({
                channelId: targetChannel,
                sender: i % 2 === 0 ? userA._id : userB._id,
                content: `Real rehearsal message #${i + 1} for testing tenancy migration backfill`,
                createdAt: new Date(),
                updatedAt: new Date()
                // Note: orgId omitted intentionally to verify migration backfill
            });
        }

        // 3. Ensure 1 DM conversation and messages (WITHOUT orgId)
        let conv = await db.collection('conversations').findOne({
            participants: { $all: [userA._id, userB._id] }
        });

        if (!conv) {
            const res = await db.collection('conversations').insertOne({
                participants: [userA._id, userB._id],
                createdAt: new Date(),
                updatedAt: new Date()
                // orgId omitted intentionally
            });
            conv = { _id: res.insertedId };
        } else {
            // Unset orgId if we want to test backfill
            await db.collection('conversations').updateOne(
                { _id: conv._id },
                { $unset: { orgId: "" } }
            );
        }

        // Ensure direct messages exist in this conversation (WITHOUT orgId)
        const currentDmCount = await db.collection('directmessages').countDocuments({ conversationId: conv._id });
        if (currentDmCount < 2) {
            await db.collection('directmessages').insertMany([
                {
                    conversationId: conv._id,
                    sender: userA._id,
                    receiver: userB._id,
                    content: 'Hey Bob, checking in on the security hotfix.',
                    createdAt: new Date(),
                    updatedAt: new Date()
                },
                {
                    conversationId: conv._id,
                    sender: userB._id,
                    receiver: userA._id,
                    content: 'Looks great Alice, ready for the migration rehearsal.',
                    createdAt: new Date(),
                    updatedAt: new Date()
                }
            ]);
        }

        // Also unset orgId on messages that don't have it or remove orgId from some messages
        await db.collection('messages').updateMany(
            { content: /rehearsal/ },
            { $unset: { orgId: "" } }
        );
        await db.collection('directmessages').updateMany(
            { conversationId: conv._id },
            { $unset: { orgId: "" } }
        );

        console.log('Seeded real rehearsal chat data successfully in orbit database:');
        console.log('- Channels:', await db.collection('channels').countDocuments());
        console.log('- Messages:', await db.collection('messages').countDocuments());
        console.log('- Conversations:', await db.collection('conversations').countDocuments());
        console.log('- Direct Messages:', await db.collection('directmessages').countDocuments());

        await mongoose.disconnect();
    } catch (err) {
        console.error('Error seeding rehearsal data:', err);
        process.exit(1);
    }
})();
