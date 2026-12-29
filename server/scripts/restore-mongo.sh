#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# DukaanOS Safe MongoDB Restoration Script
# NEVER reads .env MONGODB_URI automatically. Hard-blocks production overwrites.
# Usage:
#   TARGET_MONGODB_URI="<isolated_recovery_uri>" ./scripts/restore-mongo.sh <backup_file.gz>
# ==============================================================================

if [[ $# -lt 1 ]]; then
  echo "Usage: TARGET_MONGODB_URI=<recovery_uri> $0 <backup_file.gz>" >&2
  exit 1
fi

BACKUP_FILE="$1"
TARGET_URI="${TARGET_MONGODB_URI:-}"

if [[ ! -f "${BACKUP_FILE}" || ! -s "${BACKUP_FILE}" ]]; then
  echo "ERROR: Backup file '${BACKUP_FILE}' not found or empty." >&2
  exit 1
fi

if [[ -z "${TARGET_URI}" ]]; then
  echo "SAFETY BLOCK: TARGET_MONGODB_URI is required. This script NEVER falls back to .env MONGODB_URI." >&2
  exit 1
fi

if ! command -v mongorestore >/dev/null 2>&1; then
  echo "ERROR: mongorestore is not installed. Install MongoDB Database Tools first." >&2
  exit 1
fi

gzip -t "${BACKUP_FILE}"

CHECKSUM_FILE="${BACKUP_FILE}.sha256"
if [[ -f "${CHECKSUM_FILE}" ]]; then
  echo "==> Verifying SHA256 checksum..."
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 -c "${CHECKSUM_FILE}"
  elif command -v sha256sum >/dev/null 2>&1; then
    sha256sum -c "${CHECKSUM_FILE}"
  fi
fi

DB_NAME=$(echo "${TARGET_URI}" | sed -E 's|\?.*$||; s|/+$||; s|^[^:]+://[^/]+/||')
DB_LOWER=$(echo "${DB_NAME}" | tr '[:upper:]' '[:lower:]')

if [[ -z "${DB_NAME}" ]]; then
  echo "ERROR: TARGET_MONGODB_URI must include an explicit target database name." >&2
  exit 1
fi

if [[ "${DB_LOWER}" == "dukaanos" || ( "${DB_LOWER}" != *"_recovery_"* && "${DB_LOWER}" != *"_test"* && "${DB_LOWER}" != *"_dev"* ) ]]; then
  if [[ "${ALLOW_PRODUCTION_RESTORE:-}" != "YES" ]]; then
    echo "SAFETY BLOCK: Refusing to restore into database '${DB_NAME}'. Use an isolated recovery database (e.g. DukaanOS_recovery_YYYYMMDD)." >&2
    exit 1
  fi
  echo "CRITICAL WARNING: About to restore into database '${DB_NAME}'."
  read -r -p "Type RESTORE_PRODUCTION to confirm: " CONFIRM
  if [[ "${CONFIRM}" != "RESTORE_PRODUCTION" ]]; then
    echo "Aborted safely." >&2
    exit 1
  fi
fi

echo "==> Restoring MongoDB backup into '${DB_NAME}'..."
mongorestore --uri="${TARGET_URI}" --archive="${BACKUP_FILE}" --gzip

echo "==> [DukaanOS Restore] Restoration completed into '${DB_NAME}'."
