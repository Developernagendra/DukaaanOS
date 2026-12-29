#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# DukaanOS Safe MongoDB Backup Script
# Usage: MONGODB_URI="<uri>" ./scripts/backup-mongo.sh [backup_dir]
# ==============================================================================

BACKUP_DIR="${1:-${BACKUP_DIR:-./backups}}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/dukaanos_mongo_${TIMESTAMP}.gz"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

if ! command -v mongodump >/dev/null 2>&1; then
  echo "ERROR: mongodump is not installed. Install MongoDB Database Tools first." >&2
  exit 1
fi

if [[ -z "${MONGODB_URI:-}" ]]; then
  echo "ERROR: MONGODB_URI environment variable is not set." >&2
  echo "Pass MONGODB_URI explicitly instead of auto-reading .env." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

echo "==> [DukaanOS Backup] Creating gzip-compressed mongodump archive..."
mongodump --uri="${MONGODB_URI}" --archive="${BACKUP_FILE}" --gzip --quiet
chmod 600 "${BACKUP_FILE}"

# Compute SHA256 checksum for tamper and corruption detection
if command -v shasum >/dev/null 2>&1; then
  shasum -a 256 "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
elif command -v sha256sum >/dev/null 2>&1; then
  sha256sum "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
fi

# Verify gzip integrity immediately
gzip -t "${BACKUP_FILE}"

FILE_SIZE=$(ls -lh "${BACKUP_FILE}" | awk '{print $5}')
echo "==> [DukaanOS Backup] Success! Verified archive: ${BACKUP_FILE} (${FILE_SIZE})"
if [[ -f "${CHECKSUM_FILE}" ]]; then
  echo "==> Checksum saved to: ${CHECKSUM_FILE}"
fi

# Retention cleanup: remove local backups older than RETENTION_DAYS
find "${BACKUP_DIR}" -type f \( -name "dukaanos_mongo_*.gz" -o -name "dukaanos_mongo_*.gz.sha256" \) -mtime "+${RETENTION_DAYS}" -exec rm -f {} + 2>/dev/null || true

echo "==> [DukaanOS Backup] Complete."
