const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../src/modules/auth/user.model');
const logger = require('../src/utils/logger');

/**
 * Migration 002: Email Verification Backfill
 * Backfills emailVerifiedAt = new Date() for all existing users created before email verification was required.
 * Idempotent: Subsequent runs verify 0 users.
 * 
 * Usage:
 *   node scripts/migrate-002-email-verification.js --dry-run
 *   node scripts/migrate-002-email-verification.js --yes
 */
async function migrateEmailVerification({ dryRun = false, quiet = false } = {}) {
    const log = (msg) => { if (!quiet) console.log(msg); };
    const info = (msg) => { if (!quiet) logger.info(msg); };

    info(`Starting Email Verification Migration (dryRun: ${dryRun})...`);

    const totalUsers = await User.countDocuments({});
    const verifiedUsers = await User.countDocuments({ emailVerifiedAt: { $ne: null } });
    const unverifiedUsers = await User.countDocuments({
        $or: [
            { emailVerifiedAt: null },
            { emailVerifiedAt: { $exists: false } }
        ]
    });

    log(`Initial User Verification Status:`);
    log(`  - Total users:       ${totalUsers}`);
    log(`  - Already verified:  ${verifiedUsers}`);
    log(`  - Needing backfill:  ${unverifiedUsers}\n`);

    const stats = {
        dryRun,
        totalUsers,
        alreadyVerified: verifiedUsers,
        usersMigrated: 0
    };

    if (unverifiedUsers === 0) {
        log(`No unverified users requiring migration. Database is up to date.\n`);
        return stats;
    }

    if (dryRun) {
        log(`[DRY-RUN] Would backfill emailVerifiedAt for ${unverifiedUsers} users.`);
        stats.usersMigrated = unverifiedUsers;
    } else {
        const updateResult = await User.updateMany(
            {
                $or: [
                    { emailVerifiedAt: null },
                    { emailVerifiedAt: { $exists: false } }
                ]
            },
            {
                $set: {
                    emailVerifiedAt: new Date()
                },
                $unset: {
                    emailVerificationToken: 1,
                    emailVerificationExpires: 1
                }
            }
        );

        stats.usersMigrated = updateResult.modifiedCount;
        log(`[APPLIED] Successfully backfilled emailVerifiedAt for ${stats.usersMigrated} users.\n`);
    }

    return stats;
}

if (require.main === module) {
    const isDryRun = process.argv.includes('--dry-run');
    const isYes = process.argv.includes('--yes');
    const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/orbit';

    let dbName = 'unknown';
    try {
        const parsed = new URL(mongoUri.replace('mongodb+srv://', 'https://').replace('mongodb://', 'https://'));
        dbName = parsed.pathname.replace(/^\//, '') || 'orbit';
    } catch {
        dbName = mongoUri.split('/').pop().split('?')[0] || 'orbit';
    }

    console.log(`\n============================================================`);
    console.log(` EMAIL VERIFICATION MIGRATION: 002-email-verification`);
    console.log(` Target Database: [${dbName}]`);
    console.log(` Execution Mode:  ${isDryRun ? 'DRY-RUN (read-only)' : isYes ? 'APPLY (changes will be written)' : 'UNCONFIRMED'}`);
    console.log(`============================================================\n`);

    if (!isDryRun && !isYes) {
        console.error(`[ERROR] Refusing to apply live database migration to database "${dbName}".`);
        console.error(`You must pass either:`);
        console.error(`  --dry-run  (inspect planned changes safely)`);
        console.error(`  --yes      (confirm and apply mutations to the database)`);
        console.error(`Example: node scripts/migrate-002-email-verification.js --dry-run`);
        console.error(`         node scripts/migrate-002-email-verification.js --yes\n`);
        process.exit(1);
    }

    mongoose.connect(mongoUri)
        .then(() => migrateEmailVerification({ dryRun: isDryRun }))
        .then(() => {
            console.log('Migration finished successfully.');
            process.exit(0);
        })
        .catch((err) => {
            console.error(`Migration failed with error: ${err.message}`, err);
            process.exit(1);
        })
        .finally(() => mongoose.disconnect());
}

module.exports = { migrateEmailVerification };
