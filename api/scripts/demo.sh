#!/usr/bin/env bash
set -euo pipefail
node db/setup.cjs catalog
export PORT=${PORT:-3261}
node dist/identity/worker.js &
worker=$!
trap 'kill "$worker" 2>/dev/null || true' EXIT
node dist/main.js
