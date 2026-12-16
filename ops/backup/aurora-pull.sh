#!/usr/bin/env bash
# Roda no Aurora: busca o dump diário do servidor, confere e guarda 30 dias.
# Fica fora do restic do Aurora de propósito: a retenção dele (6 meses) manteria
# contas excluídas por mais tempo que os 30 dias da Especificação 0.2.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
dir=${VACATION_BACKUP_DIR:-/srv/aurora/backups/vacation}
host=${VACATION_BACKUP_HOST:?defina VACATION_BACKUP_HOST, ex. vacation-backup@servidor}
key=${VACATION_BACKUP_KEY:-/srv/aurora/secrets/vacation-backup.key}
mkdir -p "$dir"
name="vacation-$(date -u +%Y%m%dT%H%M%SZ).dump"
tmp="$dir/.$name.partial"
trap 'rm -f "$tmp"' EXIT
ssh -i "$key" -o BatchMode=yes -o IdentitiesOnly=yes "$host" >"$tmp"
# Restaurar em banco descartável é a prova de que a cópia serve.
bash "$here/restore-check.sh" "$tmp"
mv "$tmp" "$dir/$name"
# Só apaga depois de guardar uma cópia nova e conferida.
find "$dir" -maxdepth 1 -name 'vacation-*.dump' -mtime +29 -delete
echo "Backup guardado: $dir/$name"
