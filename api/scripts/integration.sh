#!/usr/bin/env bash
set -euo pipefail
node db/setup.cjs
NODE_ENV=test node scripts/smoke.cjs
node_modules/.bin/vitest run test/integration --no-file-parallelism --sequence.shuffle --sequence.seed=321
