# Production Migration Runbook: 001-tenancy

This runbook documents the exact, verified steps required to execute the `001-tenancy` migration on production systems safely with zero downtime and rollback capability.

---

## Pre-Requisites & Verification

- Target migration script: `scripts/migrate-001-tenancy.js` (or `server/scripts/migrate-001-tenancy.js`)
- Safety Gates: The script refuses execution unless `--dry-run` or `--yes` is passed.
- Scopes:
  - Backfills `orgId` on `Message` (derived from parent `Channel.orgId`).
  - Backfills `orgId` on `Conversation` (derived from participant memberships).
  - Backfills `orgId` on `DirectMessage` (derived from parent `Conversation.orgId`).
  - Backfills `Organization.nameLower` (`name.trim().toLowerCase()`) and creates sparse unique index `{ nameLower: 1 }`.
  - Audits and reports orphan messages and collisions prior to mutations.

---

## Step-by-Step Production Execution Runbook

### Phase 1: Full Production Backup
Before touching the database, generate a compressed binary mongodump archive.

```bash
# 1. Create a timestamped backup directory
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_ARCHIVE="./backups/backup-orbit-prod-${TIMESTAMP}.gz"
mkdir -p ./backups

# 2. Execute mongodump against production database
mongodump --uri="$PROD_MONGO_URI" --gzip --archive="${BACKUP_ARCHIVE}"

# 3. Verify backup file exists and has non-zero size
ls -lh "${BACKUP_ARCHIVE}"
```

---

### Phase 2: Staging Validation in Scratch Database
Restore the backup archive into a separate, isolated scratch database to validate the migration end-to-end without touching production data.

```bash
# 1. Define scratch database URI
SCRATCH_MONGO_URI="mongodb://localhost:27017/orbit_migration_scratch"

# 2. Restore production dump into scratch database
mongorestore --uri="${SCRATCH_MONGO_URI}" --drop --gzip --archive="${BACKUP_ARCHIVE}"

# 3. Execute dry-run against the scratch database
MONGO_URI="${SCRATCH_MONGO_URI}" node scripts/migrate-001-tenancy.js --dry-run

# 4. Review dry-run output:
#    - Verify zero unhandled errors.
#    - Inspect any reported organization name collisions.
#    - Inspect any orphan records reported.

# 5. Execute real migration run on scratch database
MONGO_URI="${SCRATCH_MONGO_URI}" node scripts/migrate-001-tenancy.js --yes

# 6. Verify idempotency on scratch database (must report 0 migrated documents)
MONGO_URI="${SCRATCH_MONGO_URI}" node scripts/migrate-001-tenancy.js --yes

# 7. Compare document counts and verify indexes on scratch database
mongosh "${SCRATCH_MONGO_URI}" --eval '
  print("Organizations:", db.organizations.countDocuments({ nameLower: { $exists: true } }));
  print("Messages with orgId:", db.messages.countDocuments({ orgId: { $exists: true } }));
  print("DirectMessages with orgId:", db.directmessages.countDocuments({ orgId: { $exists: true } }));
  print("Indexes on organizations:", JSON.stringify(db.organizations.getIndexes()));
'
```

---

### Phase 3: Production Execution
Once validated cleanly in the scratch database, execute on production.

```bash
# 1. Run dry-run on production to get baseline pre-migration counts
MONGO_URI="$PROD_MONGO_URI" node scripts/migrate-001-tenancy.js --dry-run

# 2. Execute live migration on production with confirmation flag
MONGO_URI="$PROD_MONGO_URI" node scripts/migrate-001-tenancy.js --yes

# 3. Verify idempotence on production (must report 0 migrated documents)
MONGO_URI="$PROD_MONGO_URI" node scripts/migrate-001-tenancy.js --yes

# 4. Post-migration verification
mongosh "$PROD_MONGO_URI" --eval '
  print("Indexes on organizations:");
  db.organizations.getIndexes().forEach(idx => print(" - " + idx.name));
'
```

---

### Rollback Strategy (If Unrecoverable Failure Occurs)

If a hard failure occurs during the production run:

```bash
# Restore from the pre-migration snapshot taken in Phase 1
mongorestore --uri="$PROD_MONGO_URI" --drop --gzip --archive="${BACKUP_ARCHIVE}"
```
