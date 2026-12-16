#!/usr/bin/env bash
# Restaura um dump num PostGIS descartável, sem rede, e confere a integridade.
# Uso: restore-check.sh <arquivo.dump>
set -euo pipefail
dump=${1:?informe o arquivo .dump}
[[ -s "$dump" ]] || { echo "Dump vazio: $dump" >&2; exit 1; }
image=postgis/postgis:17-3.5@sha256:01a6a70e41e6c4467c8f55f6063555ed72db2d6662cd0d571040d42eadaeb6f6
name="vacation-restore-$$"
docker run --rm -d --name "$name" --network none --memory 768m \
  --tmpfs /var/lib/postgresql/data:rw,size=2g \
  -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=restored "$image" >/dev/null
trap 'docker stop "$name" >/dev/null 2>&1 || true' EXIT
for i in {1..60}; do
  docker exec "$name" sh -c 'test "$(cat /proc/1/comm)" = postgres && pg_isready -q -U postgres -d restored' && break
  [[ $i == 60 ]] && { echo "Banco de conferência indisponível" >&2; exit 1; }
  sleep 1
done
# template0 vem sem as extensões que a imagem instala; o dump traz as dele.
docker exec "$name" createdb -U postgres -T template0 check
docker exec -i "$name" pg_restore -U postgres -d check --no-owner --no-privileges --exit-on-error <"$dump"
q() { docker exec "$name" psql -U postgres -d check -XAtq -v ON_ERROR_STOP=1 -c "$1"; }
q "SELECT 'lugares='||count(*) FROM vacation.place"
q "SELECT 'publicacoes='||count(*) FROM vacation.post"
q "SELECT 'contas='||count(*) FROM vacation_auth.\"user\""
# O resumo do mapa restaurado precisa bater com o cálculo direto.
diff=$(q "SELECT count(*) FROM (SELECT place_id,count(*)::int n FROM vacation.public_post GROUP BY 1) a
 FULL JOIN (SELECT s.place_id,s.posts n FROM vacation.place_summary s
  JOIN vacation.place l ON l.id=s.place_id AND l.visible) b USING (place_id)
 WHERE a.n IS DISTINCT FROM b.n")
[[ "$diff" == 0 ]] || { echo "Resumo do mapa diverge em $diff lugares" >&2; exit 1; }
echo "Restauração conferida"
