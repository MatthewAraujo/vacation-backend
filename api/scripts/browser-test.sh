#!/usr/bin/env bash
set -euo pipefail
[[ "${VACATION_SOCKET:-}" =~ ^/tmp/vacation-[[:alnum:]_]+/socket$ ]] || exit 2
export VACATION_API_PORT=13261 VACATION_PORT=15261
export VACATION_WEB_ORIGIN="http://127.0.0.1:$VACATION_PORT"
export VACATION_TEST_INBOX
VACATION_TEST_INBOX=$(mktemp -d "${VACATION_SOCKET%/socket}/inbox-XXXXXX")
node db/setup.cjs catalog
PORT=$VACATION_API_PORT node dist/main.js &
api_pid=$!
node dist/identity/worker.js &
worker_pid=$!
trap 'kill "$api_pid" "$worker_pid" 2>/dev/null || true; wait || true' EXIT
for attempt in {1..60}; do
  kill -0 "$api_pid" "$worker_pid"
  if curl --max-time 1 -fsS "http://127.0.0.1:$VACATION_API_PORT/health" >/dev/null 2>&1; then
    cd ../web
    pnpm test
    exit
  fi
  sleep .25
done
echo "API de teste indisponível" >&2
exit 1
