#!/usr/bin/env bash
set -euo pipefail
node db/setup.cjs
NODE_ENV=test node db/bench/read.cjs
