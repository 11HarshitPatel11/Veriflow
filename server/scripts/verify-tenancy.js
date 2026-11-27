const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

(async () => {
    try {
        const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/orbit_scratch';
        console.log(`Connecting to ${mongoUri.replace(/\/\/.*@/, '//<redacted>@')} for post-migration verification...`);
        await mongoose.connect(mongoUri);
        const db = mongoose.connection.db;

        let allValid = true;

        // 1. Verify Messages
        const totalMessages = await db.collection('messages').countDocuments();
        const unassignedMessages = await db.collection('messages').countDocuments({
            $or: [{ orgId: { $exists: false } }, { orgId: null }]
        });
        console.log(`Messages: Total = ${totalMessages}, Missing orgId = ${unassignedMessages}`);
        if (unassignedMessages > 0) allValid = false;

        // 2. Verify Direct Messages
        const totalDMs = await db.collection('directmessages').countDocuments();
        const unassignedDMs = await db.collection('directmessages').countDocuments({
            $or: [{ orgId: { $exists: false } }, { orgId: null }]
        });
        console.log(`DirectMessages: Total = ${totalDMs}, Missing orgId = ${unassignedDMs}`);
        if (unassignedDMs > 0) allValid = false;

        // 3. Verify Conversations
        const totalConversations = await db.collection('conversations').countDocuments();
        const unassignedConvs = await db.collection('conversations').countDocuments({
            $or: [{ orgId: { $exists: false } }, { orgId: null }]
        });
        console.log(`Conversations: Total = ${totalConversations}, Missing orgId = ${unassignedConvs}`);
        if (unassignedConvs > 0) allValid = false;

        // 4. Verify Organizations
        const totalOrgs = await db.collection('organizations').countDocuments();
        const missingNameLower = await db.collection('organizations').countDocuments({
            $or: [{ nameLower: { $exists: false } }, { nameLower: null }, { nameLower: "" }]
        });
        console.log(`Organizations: Total = ${totalOrgs}, Missing nameLower = ${missingNameLower}`);
        if (missingNameLower > 0) allValid = false;

        console.log('\n============================================================');
        if (allValid) {
            console.log(' VERIFICATION SUCCESS: 100% of messages, DMs, conversations have valid orgId, and all orgs have nameLower.');
        } else {
            console.error(' VERIFICATION FAILURE: Some documents are missing orgId or nameLower!');
            process.exit(1);
        }
        console.log('============================================================\n');

        await mongoose.disconnect();
    } catch (err) {
        console.error('Verification script error:', err);
        process.exit(1);
    }
})();
