#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# DukaanOS Automated MongoDB Backup Script
# Usage: ./backup-mongo.sh [backup_dir]
# ==============================================================================

BACKUP_DIR="${1:-${BACKUP_DIR:-./backups}}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/dukaanos_mongo_${TIMESTAMP}.gz"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"

mkdir -p "${BACKUP_DIR}"

echo "==> [DukaanOS MongoDB Backup] Starting database backup..."
echo "==> Destination: ${BACKUP_FILE}"

if [[ -z "${MONGODB_URI:-}" ]]; then
  if [[ -f "./.env" ]]; then
    export MONGODB_URI=$(grep -E '^MONGODB_URI=' ./.env | cut -d '=' -f 2- | tr -d '"'\')
  fi
fi

if [[ -z "${MONGODB_URI:-}" ]]; then
  echo "ERROR: MONGODB_URI is not set." >&2
  exit 1
fi

# Run mongodump creating a single compressed archive file
mongodump --uri="${MONGODB_URI}" --archive="${BACKUP_FILE}" --gzip

# Compute SHA256 checksum for tamper and corruption detection
if command -v shasum >/dev/null 2>&1; then
  shasum -a 256 "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
elif command -v sha256sum >/dev/null 2>&1; then
  sha256sum "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
fi

FILE_SIZE=$(ls -lh "${BACKUP_FILE}" | awk '{print $5}')
echo "==> [DukaanOS Backup] Success! Created ${BACKUP_FILE} (${FILE_SIZE})"
echo "==> Checksum saved to ${CHECKSUM_FILE}"

# Retention Cleanup: remove local backups older than RETENTION_DAYS
echo "==> [DukaanOS Backup] Cleaning up local backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -type f \( -name "dukaanos_mongo_*.gz" -o -name "dukaanos_mongo_*.gz.sha256" \) -mtime "+${RETENTION_DAYS}" -exec rm -f {} + 2>/dev/null || true

echo "==> [DukaanOS Backup] Backup process complete."
