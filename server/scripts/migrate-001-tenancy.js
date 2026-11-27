const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

const Organization = require('../src/modules/organization/organization.model');
const User = require('../src/modules/auth/user.model');
const Channel = require('../src/modules/communication/channels/channel.model');
const Message = require('../src/modules/communication/channels/message.model');
const Conversation = require('../src/modules/communication/dm/conversation.model');
const DirectMessage = require('../src/modules/communication/dm/directMessage.model');
const logger = require('../src/utils/logger');

/**
 * Migration 001: Tenancy & Org-Scoping
 * Backfills orgId on Message, DirectMessage, and Conversation.
 * Backfills Organization.nameLower and reports duplicate collisions prior to unique indexing.
 * Identifies and reports orphan messages whose parent channels/conversations no longer exist.
 * 
 * Supports dry-run execution: node scripts/migrate-001-tenancy.js --dry-run
 */
async function migrateTenancy({ dryRun = false, quiet = false } = {}) {
    const log = (msg) => { if (!quiet) console.log(msg); };
    const warn = (msg) => { if (!quiet) console.warn(msg); };
    const info = (msg) => { if (!quiet) logger.info(msg); };

    info(`Starting Tenancy Migration (dryRun: ${dryRun})...`);

    // Total documents in relevant collections before migration
    const orgCount = await Organization.countDocuments({});
    const convCount = await Conversation.countDocuments({});
    const dmCount = await DirectMessage.countDocuments({});
    const msgCount = await Message.countDocuments({});
    const channelCount = await Channel.countDocuments({});

    log(`Initial Collection Document Counts:`);
    log(`  - organizations:    ${orgCount}`);
    log(`  - channels:         ${channelCount}`);
    log(`  - conversations:    ${convCount}`);
    log(`  - directmessages:   ${dmCount}`);
    log(`  - messages:         ${msgCount}\n`);

    const stats = {
        dryRun,
        organizationsScanned: 0,
        organizationsMigrated: 0,
        orgNameConflicts: [],
        conversationsScanned: 0,
        conversationsMigrated: 0,
        orphanConversations: [],
        directMessagesScanned: 0,
        directMessagesMigrated: 0,
        orphanDirectMessages: [],
        messagesScanned: 0,
        messagesMigrated: 0,
        orphanMessages: []
    };

    // =========================================================================
    // 1. Organization: Check for nameLower collisions and backfill
    // =========================================================================
    const allOrgs = await Organization.find({}).lean();
    stats.organizationsScanned = allOrgs.length;

    const lowerMap = new Map();
    for (const org of allOrgs) {
        const lower = (org.name || '').trim().toLowerCase();
        if (!lowerMap.has(lower)) {
            lowerMap.set(lower, []);
        }
        lowerMap.get(lower).push(org);
    }

    // Identify duplicates
    for (const [nameLower, orgs] of lowerMap.entries()) {
        if (orgs.length > 1) {
            stats.orgNameConflicts.push({
                nameLower,
                count: orgs.length,
                organizations: orgs.map(o => ({ _id: o._id, name: o.name, createdAt: o.createdAt }))
            });
        }
    }

    if (stats.orgNameConflicts.length > 0) {
        warn(`[!] CONFLICT WARNING: Found ${stats.orgNameConflicts.length} organization name collision group(s):`);
        for (const conflict of stats.orgNameConflicts) {
            warn(`    Group "${conflict.nameLower}":`);
            for (const o of conflict.organizations) {
                warn(`      - ID: ${o._id}, Name: "${o.name}", Created: ${o.createdAt}`);
            }
        }
        warn(`[!] RESOLUTION REQUIRED: Rename or merge conflicting organizations in MongoDB before building unique index on nameLower.`);
    } else {
        // Backfill nameLower if no conflicts exist
        for (const org of allOrgs) {
            const lower = (org.name || '').trim().toLowerCase();
            if (!org.nameLower || org.nameLower !== lower) {
                stats.organizationsMigrated++;
                if (!dryRun) {
                    await Organization.updateOne({ _id: org._id }, { $set: { nameLower: lower } });
                }
            }
        }

        // Build unique index only if not dryRun and no conflicts exist
        if (!dryRun) {
            try {
                await Organization.collection.createIndex({ nameLower: 1 }, { unique: true, sparse: true });
                info('Unique index on Organization.nameLower created successfully.');
            } catch (idxErr) {
                warn(`Could not create unique index on Organization.nameLower: ${idxErr.message}`);
            }
        }
    }

    // =========================================================================
    // 2. Conversation: Backfill orgId
    // =========================================================================
    const conversationOrgMap = new Map();
    // Pre-populate with existing conversation orgIds
    const existingConvs = await Conversation.find({ orgId: { $exists: true, $ne: null } }, { _id: 1, orgId: 1 }).lean();
    for (const c of existingConvs) {
        conversationOrgMap.set(c._id.toString(), c.orgId);
    }

    const unassignedConversations = await Conversation.find({
        $or: [{ orgId: { $exists: false } }, { orgId: null }]
    });
    stats.conversationsScanned = unassignedConversations.length;

    for (const conv of unassignedConversations) {
        if (!conv.participants || conv.participants.length === 0) {
            stats.orphanConversations.push({
                conversationId: conv._id,
                reason: 'No participants associated with conversation'
            });
            continue;
        }

        // Find users to deduce organization
        const users = await User.find({ _id: { $in: conv.participants } }).lean();
        if (!users.length) {
            stats.orphanConversations.push({
                conversationId: conv._id,
                reason: 'Participants no longer exist in database'
            });
            continue;
        }

        // Find common organization
        let deducedOrgId = null;
        if (users.length >= 2) {
            const orgsUser0 = (users[0].organizations || []).map(o => o.orgId.toString());
            const orgsUser1 = (users[1].organizations || []).map(o => o.orgId.toString());
            const common = orgsUser0.filter(id => orgsUser1.includes(id));
            if (common.length > 0) {
                deducedOrgId = common[0];
            }
        }

        // Fallback to primary organization of first available participant
        if (!deducedOrgId && users[0].organizations && users[0].organizations.length > 0) {
            deducedOrgId = users[0].organizations[0].orgId;
        }

        if (deducedOrgId) {
            stats.conversationsMigrated++;
            conversationOrgMap.set(conv._id.toString(), deducedOrgId);
            if (!dryRun) {
                await Conversation.updateOne({ _id: conv._id }, { $set: { orgId: deducedOrgId } });
            }
        } else {
            stats.orphanConversations.push({
                conversationId: conv._id,
                reason: 'Could not determine organization from participants'
            });
        }
    }

    // =========================================================================
    // 3. DirectMessage: Backfill orgId from parent Conversation
    // =========================================================================
    const unassignedDMs = await DirectMessage.find({
        $or: [{ orgId: { $exists: false } }, { orgId: null }]
    });
    stats.directMessagesScanned = unassignedDMs.length;

    for (const dm of unassignedDMs) {
        const conv = await Conversation.findById(dm.conversationId).lean();
        if (!conv) {
            stats.orphanDirectMessages.push({
                dmId: dm._id,
                conversationId: dm.conversationId,
                reason: 'Parent conversation does not exist'
            });
            continue;
        }

        const targetOrgId = conv.orgId || conversationOrgMap.get(conv._id.toString());
        if (!targetOrgId) {
            stats.orphanDirectMessages.push({
                dmId: dm._id,
                conversationId: dm.conversationId,
                reason: 'Parent conversation has no orgId'
            });
            continue;
        }

        stats.directMessagesMigrated++;
        if (!dryRun) {
            await DirectMessage.updateOne({ _id: dm._id }, { $set: { orgId: targetOrgId } });
        }
    }

    // =========================================================================
    // 4. Message (Channel): Backfill orgId from parent Channel
    // =========================================================================
    const unassignedMessages = await Message.find({
        $or: [{ orgId: { $exists: false } }, { orgId: null }]
    });
    stats.messagesScanned = unassignedMessages.length;

    for (const msg of unassignedMessages) {
        const channel = await Channel.findById(msg.channelId).lean();
        if (!channel) {
            stats.orphanMessages.push({
                messageId: msg._id,
                channelId: msg.channelId,
                reason: 'Parent channel does not exist'
            });
            continue;
        }

        if (!channel.orgId) {
            stats.orphanMessages.push({
                messageId: msg._id,
                channelId: msg.channelId,
                reason: 'Parent channel has no orgId'
            });
            continue;
        }

        stats.messagesMigrated++;
        if (!dryRun) {
            await Message.updateOne({ _id: msg._id }, { $set: { orgId: channel.orgId } });
        }
    }

    // Log summary report
    log('\n============================================================');
    log(` MIGRATION SUMMARY ${dryRun ? '(DRY RUN - NO CHANGES WRITTEN)' : '(APPLIED)'}`);
    log('============================================================');
    log(`Collection Document Counts & Outcomes:`);
    log(`  Organizations:    Total: ${orgCount} | Scanned: ${stats.organizationsScanned} | Backfilled: ${stats.organizationsMigrated} | Collisions: ${stats.orgNameConflicts.length}`);
    log(`  Conversations:    Total: ${convCount} | Scanned: ${stats.conversationsScanned} | Backfilled: ${stats.conversationsMigrated} | Orphans: ${stats.orphanConversations.length}`);
    log(`  Direct Messages:  Total: ${dmCount} | Scanned: ${stats.directMessagesScanned} | Backfilled: ${stats.directMessagesMigrated} | Orphans: ${stats.orphanDirectMessages.length}`);
    log(`  Channel Messages: Total: ${msgCount} | Scanned: ${stats.messagesScanned} | Backfilled: ${stats.messagesMigrated} | Orphans: ${stats.orphanMessages.length}`);
    log('============================================================\n');

    return stats;
}

const isMain = require.main === module || (require.main && require.main.filename && require.main.filename.endsWith('migrate-001-tenancy.js'));
if (isMain) {
    const isDryRun = process.argv.includes('--dry-run');
    const isYes = process.argv.includes('--yes');
    const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/orbit';

    // Parse database name safely from URI
    let dbName = 'unknown';
    try {
        const parsed = new URL(mongoUri.replace('mongodb+srv://', 'https://').replace('mongodb://', 'https://'));
        dbName = parsed.pathname.replace(/^\//, '') || 'orbit';
    } catch {
        dbName = mongoUri.split('/').pop().split('?')[0] || 'orbit';
    }

    console.log(`\n============================================================`);
    console.log(` TENANCY MIGRATION: 001-tenancy`);
    console.log(` Target Database: [${dbName}]`);
    console.log(` Execution Mode:  ${isDryRun ? 'DRY-RUN (read-only)' : isYes ? 'APPLY (changes will be written)' : 'UNCONFIRMED'}`);
    console.log(`============================================================\n`);

    if (!isDryRun && !isYes) {
        console.error(`[ERROR] Refusing to apply live database migration to database "${dbName}".`);
        console.error(`You must pass either:`);
        console.error(`  --dry-run  (inspect planned changes, collisions, and orphans safely)`);
        console.error(`  --yes      (confirm and apply mutations to the database)`);
        console.error(`Example: node scripts/migrate-001-tenancy.js --dry-run`);
        console.error(`         node scripts/migrate-001-tenancy.js --yes\n`);
        process.exit(1);
    }

    mongoose.connect(mongoUri)
        .then(() => migrateTenancy({ dryRun: isDryRun }))
        .then((stats) => {
            if (stats.orgNameConflicts.length > 0) {
                console.warn('Migration completed with unresolved organization name collisions.');
                process.exit(2);
            }
            process.exit(0);
        })
        .catch((err) => {
            console.error(`Migration failed with error: ${err.message}`, err);
            process.exit(1);
        })
        .finally(() => mongoose.disconnect());
}

module.exports = { migrateTenancy };
