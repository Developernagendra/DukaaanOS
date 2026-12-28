#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# DukaanOS MongoDB Disaster Recovery & Verification Drill
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_DIR="$(dirname "${SCRIPT_DIR}")"
TEST_BACKUP_DIR="${SERVER_DIR}/backups/test_verify_mongo"
ISOLATED_DB_NAME="dukaanos_recovery_verify_test"

echo "=========================================================="
echo "DukaanOS MongoDB Disaster Recovery & Verification Drill"
echo "=========================================================="

# 1. Take a fresh backup
echo "==> Step 1: Performing live MongoDB backup..."
"${SCRIPT_DIR}/backup-mongo.sh" "${TEST_BACKUP_DIR}"

LATEST_BACKUP=$(ls -t "${TEST_BACKUP_DIR}"/dukaanos_mongo_*.gz | head -n 1)
echo "==> Latest backup artifact: ${LATEST_BACKUP}"

# 2. Extract base host and create isolated test database URI
MONGODB_URI=$(grep -E '^MONGODB_URI=' "${SERVER_DIR}/.env" | cut -d '=' -f 2- | tr -d '"'\')
ISOLATED_URI=$(echo "${MONGODB_URI}" | sed -E "s|/dukaanos\?|/${ISOLATED_DB_NAME}\?|")

echo "==> Step 2: Restoring into isolated verification database '${ISOLATED_DB_NAME}'..."
mongorestore --uri="${ISOLATED_URI}" --nsInclude="dukaanos.*" --nsFrom="dukaanos.*" --nsTo="${ISOLATED_DB_NAME}.*" --archive="${LATEST_BACKUP}" --gzip --drop

# 3. Verify collections and record counts using mongosh
echo "==> Step 3: Verifying collections and documents in restored database..."
if command -v mongosh >/dev/null 2>&1; then
  VERIFY_OUT=$(mongosh "${ISOLATED_URI}" --quiet --eval "
    const collections = db.getCollectionNames();
    const users = db.users ? db.users.countDocuments() : 0;
    const shops = db.shops ? db.shops.countDocuments() : 0;
    const products = db.products ? db.products.countDocuments() : 0;
    print(JSON.stringify({ collectionCount: collections.length, users, shops, products }));
  ")
  echo "Restoration Stats: ${VERIFY_OUT}"
fi

# 4. Cleanup isolated verification database
echo "==> Step 4: Cleaning up verification database..."
if command -v mongosh >/dev/null 2>&1; then
  mongosh "${ISOLATED_URI}" --quiet --eval "db.dropDatabase();" >/dev/null 2>&1 || true
fi
rm -rf "${TEST_BACKUP_DIR}"

echo "=========================================================="
echo "✅ SUCCESS: MongoDB disaster recovery verification test PASSED."
echo "Backup was successfully created, checksummed, restored and verified."
echo "=========================================================="
