#!/usr/bin/env bash
# Roda no servidor como comando forçado da chave de backup (authorized_keys):
#   command="/opt/vacation/ops/backup/server-dump.sh",restrict ssh-ed25519 AAAA... aurora-backup
# A chave só consegue receber o dump no stdout: sem shell, túnel ou terminal.
set -euo pipefail
exec docker exec "${VACATION_DB_CONTAINER:-vacation-db}" \
  pg_dump -U "${VACATION_DB_USER:-vacation}" -d "${VACATION_DB_NAME:-vacation}" --format=custom
