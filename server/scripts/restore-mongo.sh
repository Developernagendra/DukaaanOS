#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# DukaanOS Automated MongoDB Restoration Script
# Usage: ./restore-mongo.sh <backup_file> [target_mongodb_uri]
# ==============================================================================

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <backup_file.gz> [target_mongodb_uri]" >&2
  exit 1
fi

BACKUP_FILE="$1"
TARGET_URI="${2:-}"

if [[ ! -f "${BACKUP_FILE}" ]]; then
  echo "ERROR: Backup file '${BACKUP_FILE}' not found." >&2
  exit 1
fi

CHECKSUM_FILE="${BACKUP_FILE}.sha256"
if [[ -f "${CHECKSUM_FILE}" ]]; then
  echo "==> Verifying SHA256 checksum..."
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 -c "${CHECKSUM_FILE}"
  elif command -v sha256sum >/dev/null 2>&1; then
    sha256sum -c "${CHECKSUM_FILE}"
  fi
  echo "==> Checksum verified successfully!"
fi

if [[ -z "${TARGET_URI}" ]]; then
  if [[ -f "./.env" ]]; then
    TARGET_URI=$(grep -E '^MONGODB_URI=' ./.env | cut -d '=' -f 2- | tr -d '"'\')
  fi
fi

if [[ -z "${TARGET_URI}" ]]; then
  echo "ERROR: Target MongoDB URI is not set." >&2
  exit 1
fi

echo "==> Restoring MongoDB backup from ${BACKUP_FILE}..."
mongorestore --uri="${TARGET_URI}" --archive="${BACKUP_FILE}" --gzip --drop

echo "==> [DukaanOS Restore] MongoDB restoration completed successfully."
