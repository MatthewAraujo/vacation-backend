#!/usr/bin/env bash
# Start local demo only. Ctrl+C closes the demo database with the process group.
set -euo pipefail
cd "$(dirname "$0")"
root=$PWD
export VACATION_API_PORT=${VACATION_API_PORT:-3261}
export VACATION_WEB_ORIGIN="http://127.0.0.1:${VACATION_PORT:-5261}"
(cd api && pnpm build)
cd api
bash scripts/db-test.sh bash -ec '
 node db/setup.cjs catalog
 # Lugares do OpenStreetMap, se já baixados com pnpm osm:fetch.
 if [[ -f db/osm/rio.json ]]; then node db/osm-import.cjs; fi
 # Acervo do Commons e resumos da Wikipédia, se já baixados com pnpm archive:fetch.
 if [[ -f db/archive/commons/manifest.json ]]; then node db/archive-import.cjs; fi
 PORT=$VACATION_API_PORT node dist/main.js &
 api_pid=$!
 node dist/identity/worker.js &
 worker_pid=$!
 trap '\''kill "$api_pid" "$worker_pid" 2>/dev/null || true'\'' EXIT
 cd "$1/web"
 for i in {1..50}; do
   kill -0 "$api_pid" || exit 1
   if curl -fsS http://127.0.0.1:$VACATION_API_PORT/health >/dev/null 2>&1; then
     pnpm dev
     exit
   fi
   sleep .2
 done
 exit 1
' bash "$root"
