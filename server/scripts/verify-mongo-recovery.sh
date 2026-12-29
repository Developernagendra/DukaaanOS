#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# DukaanOS MongoDB Disaster Recovery & Verification Drill (ISOLATED ONLY)
# NEVER reads .env MONGODB_URI automatically and NEVER drops production DBs.
# Usage:
#   RECOVERY_SOURCE_URI="<non_prod_uri>" \
#   RECOVERY_TARGET_URI="<isolated_recovery_uri>" \
#   ./scripts/verify-mongo-recovery.sh
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_DIR="$(dirname "${SCRIPT_DIR}")"
TEST_BACKUP_DIR="${SERVER_DIR}/backups/test_verify_mongo"

SOURCE_URI="${RECOVERY_SOURCE_URI:-}"
TARGET_URI="${RECOVERY_TARGET_URI:-}"

if [[ -z "${SOURCE_URI}" || -z "${TARGET_URI}" ]]; then
  echo "SAFETY BLOCK: Both RECOVERY_SOURCE_URI and RECOVERY_TARGET_URI are required." >&2
  echo "This script NEVER reads production MONGODB_URI from .env automatically." >&2
  exit 1
fi

extract_db() {
  echo "$1" | sed -E 's|\?.*$||; s|/+$||; s|^[^:]+://[^/]+/||'
}

SOURCE_DB=$(extract_db "${SOURCE_URI}")
TARGET_DB=$(extract_db "${TARGET_URI}")
SOURCE_LOWER=$(echo "${SOURCE_DB}" | tr '[:upper:]' '[:lower:]')
TARGET_LOWER=$(echo "${TARGET_DB}" | tr '[:upper:]' '[:lower:]')

if [[ "${NODE_ENV:-}" == "production" ]]; then
  echo "SAFETY BLOCK: Refusing to run recovery drill with NODE_ENV=production." >&2
  exit 1
fi

if [[ "${SOURCE_DB}" == "${TARGET_DB}" ]]; then
  echo "SAFETY BLOCK: Source and target database names must be different." >&2
  exit 1
fi

if [[ "${SOURCE_LOWER}" == "dukaanos" && "${ALLOW_PROD_BACKUP_READ:-}" != "YES" ]]; then
  echo "SAFETY BLOCK: Refusing to read production database '${SOURCE_DB}' without ALLOW_PROD_BACKUP_READ=YES." >&2
  exit 1
fi

if [[ "${TARGET_LOWER}" != *"_recovery_"* && "${TARGET_LOWER}" != *"_test"* ]]; then
  echo "SAFETY BLOCK: Target database '${TARGET_DB}' must contain '_recovery_' or '_test'." >&2
  exit 1
fi

echo "==> Step 1: Backing up '${SOURCE_DB}'..."
MONGODB_URI="${SOURCE_URI}" "${SCRIPT_DIR}/backup-mongo.sh" "${TEST_BACKUP_DIR}"
LATEST_BACKUP=$(ls -t "${TEST_BACKUP_DIR}"/dukaanos_mongo_*.gz | head -n 1)

echo "==> Step 2: Restoring into isolated verification database '${TARGET_DB}'..."
TARGET_MONGODB_URI="${TARGET_URI}" "${SCRIPT_DIR}/restore-mongo.sh" "${LATEST_BACKUP}"

echo "==> Step 3: Cleaning up temporary backup artifact (isolated DB preserved for inspection)."
rm -rf "${TEST_BACKUP_DIR}"
echo "==> DONE: Safe recovery drill complete."
