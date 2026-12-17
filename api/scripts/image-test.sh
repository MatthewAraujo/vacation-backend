#!/usr/bin/env bash
# Sobe API e worker pela imagem contra o banco descartável de db-test.sh.
set -euo pipefail
[[ "${VACATION_SOCKET:-}" =~ ^/tmp/vacation-[[:alnum:]_]+/socket$ ]] || exit 2
image=${VACATION_IMAGE:-vacation-api:local}
node db/setup.cjs catalog
run=(docker run -d --rm --network none -v "$VACATION_SOCKET:$VACATION_SOCKET"
  -e VACATION_SOCKET="$VACATION_SOCKET" -e VACATION_AUTH_SECRET=image-test-secret-0123456789abcdef
  -e VACATION_WEB_ORIGIN=http://127.0.0.1:5261)
api=$("${run[@]}" "$image")
worker=$("${run[@]}" "$image" node dist/identity/worker.js)
trap 'docker stop "$api" "$worker" >/dev/null 2>&1 || true' EXIT
probe() { docker exec "$api" node -e "fetch('http://127.0.0.1:3000$1').then(async r=>{console.log(r.status,(await r.text()).slice(0,120));process.exit(r.ok?0:1)},e=>{console.error(e.message);process.exit(1)})"; }
for i in {1..40}; do probe /health >/dev/null 2>&1 && break; sleep .5; done
probe /health
probe "/search?q=Rio%20de%20Janeiro"
sleep 2
docker inspect -f '{{.State.Running}}' "$worker" | grep -qx true || { docker logs "$worker"; exit 1; }
docker exec "$api" id -un
echo "Image test passed"
