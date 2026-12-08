#!/usr/bin/env bash
# Portal + mock sync together. Ctrl-C stops both.
set -euo pipefail
npx tsx dev/mock-sync/server.ts &
MOCK=$!
trap 'kill $MOCK 2>/dev/null || true' EXIT
npx vite dev
