#!/usr/bin/env bash
# Exercita ops/backup sem servidor real: um ssh falso chama server-dump.sh
# contra o banco descartável de db-test.sh.
set -euo pipefail
[[ "${VACATION_SOCKET:-}" =~ ^/tmp/vacation-([[:alnum:]_]+)/socket$ ]] || exit 2
container="vacation-test-${BASH_REMATCH[1]}"
ops=$(cd ../ops/backup && pwd)
work=$(mktemp -d "${VACATION_SOCKET%/socket}/backup-XXXXXX")
node db/setup.cjs
psql() { docker exec "$container" psql -U postgres -d vacation_test -XAtq -v ON_ERROR_STOP=1 -c "$1"; }
psql "INSERT INTO vacation_auth.\"user\"(id,name,email,\"emailVerified\",terms_version)
 VALUES ('backup','backup_user','backup@example.invalid',true,'teste')"
expected="lugares=$(psql 'SELECT count(*) FROM vacation.place')
publicacoes=$(psql 'SELECT count(*) FROM vacation.post')
contas=$(psql 'SELECT count(*) FROM vacation_auth."user"')"

mkdir "$work/bin"
cat >"$work/bin/ssh" <<STUB
#!/usr/bin/env bash
out() { VACATION_DB_CONTAINER=$container VACATION_DB_USER=postgres VACATION_DB_NAME=vacation_test bash "$ops/server-dump.sh"; }
if [[ -n "\${FAKE_TRUNCATE:-}" ]]; then out | head -c 4000; else out; fi
STUB
chmod +x "$work/bin/ssh"
export PATH="$work/bin:$PATH" VACATION_BACKUP_DIR="$work/store" VACATION_BACKUP_HOST=fake VACATION_BACKUP_KEY=/dev/null
mkdir -m 700 "$work/store"
touch -d '31 days ago' "$work/store/vacation-old.dump"
touch -d '10 days ago' "$work/store/vacation-recent.dump"

output=$(bash "$ops/aurora-pull.sh")
echo "$output"
for line in $expected; do
  grep -qx "$line" <<<"$output" || { echo "Contagem divergente: esperado $line" >&2; exit 1; }
done
[[ ! -e "$work/store/vacation-old.dump" ]] || { echo "Cópia de 31 dias não foi apagada" >&2; exit 1; }
[[ -e "$work/store/vacation-recent.dump" ]] || { echo "Cópia de 10 dias foi apagada" >&2; exit 1; }
new=$(find "$work/store" -name 'vacation-2*.dump')
[[ $(wc -l <<<"$new") == 1 && $(stat -c %a "$new") == 600 ]] || { echo "Cópia nova ausente ou sem permissão 0600" >&2; exit 1; }
[[ $(stat -c %a "$work/store") == 700 ]] || { echo "Pasta sem permissão 0700" >&2; exit 1; }

if FAKE_TRUNCATE=1 bash "$ops/aurora-pull.sh" >/dev/null 2>&1; then
  echo "Dump truncado foi aceito" >&2; exit 1
fi
[[ $(find "$work/store" -name '*.dump' -o -name '.*partial' | wc -l) == 2 ]] || { echo "Dump truncado deixou arquivo" >&2; exit 1; }
echo "Backup test passed"
