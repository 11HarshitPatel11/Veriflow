const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const Notification = require('../src/modules/notification/notification.model');
const logger = require('../src/utils/logger');

/**
 * Migration 003: Smart Notifications Backfill
 * Backfills priority='normal', channel='in_app', and deliveredAt for legacy notifications.
 * Idempotent: Subsequent runs migrate 0 records.
 *
 * Usage:
 *   node scripts/migrate-003-smart-notifications.js --dry-run
 *   node scripts/migrate-003-smart-notifications.js --yes
 */
async function migrateSmartNotifications({ dryRun = false, quiet = false } = {}) {
    const log = (msg) => { if (!quiet) console.log(msg); };
    const info = (msg) => { if (!quiet) logger.info(msg); };

    info(`Starting Smart Notifications Migration (dryRun: ${dryRun})...`);

    const missingFilter = {
        $or: [
            { priority: { $exists: false } },
            { priority: null },
            { channel: { $exists: false } },
            { channel: null },
        ],
    };

    const total = await Notification.collection.countDocuments({});
    const needing = await Notification.collection.countDocuments(missingFilter);

    log(`Smart Notifications Migration Status: total=${total}, needingBackfill=${needing}`);

    if (needing === 0) {
        return { dryRun, total, migrated: 0 };
    }

    if (dryRun) {
        log(`[DRY-RUN] Would backfill ${needing} notifications.`);
        return { dryRun: true, total, migrated: needing };
    }

    const docs = await Notification.collection.find(missingFilter).toArray();
    const bulkOps = docs.map((doc) => ({
        updateOne: {
            filter: { _id: doc._id },
            update: {
                $set: {
                    priority: doc.priority || 'normal',
                    channel: doc.channel || 'in_app',
                    deliveredAt: doc.deliveredAt || doc.createdAt || new Date(),
                },
            },
        },
    }));

    let migrated = 0;
    if (bulkOps.length > 0) {
        const res = await Notification.collection.bulkWrite(bulkOps, { ordered: false });
        migrated = res.modifiedCount;
    }

    info(`Completed Smart Notifications Migration: migrated=${migrated}`);
    return { dryRun: false, total, migrated };
}

if (require.main === module) {
    const args = process.argv.slice(2);
    const dryRun = args.includes('--dry-run');
    const yes = args.includes('--yes');

    if (!dryRun && !yes) {
        console.error('Usage: node scripts/migrate-003-smart-notifications.js [--dry-run | --yes]');
        process.exit(1);
    }

    mongoose
        .connect(process.env.MONGO_URI)
        .then(async () => {
            await migrateSmartNotifications({ dryRun });
            await mongoose.disconnect();
            process.exit(0);
        })
        .catch((err) => {
            console.error(err);
            process.exit(1);
        });
}

module.exports = { migrateSmartNotifications };
