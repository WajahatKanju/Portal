#!/usr/bin/env bash
# Portal dev server for the REAL local stack. Starts no mocks.
# Order: start IAM, Platform and Sync, then `npm run dev:edge`, then this.
# Open the portal through the edge (default http://localhost:8080), not on :5173.
set -euo pipefail

export EDGE_URL="${EDGE_URL:-http://localhost:8080}"
unset IAM_MOCK_URL
echo "[dev:real] portal dev server on :5173, reach it through the edge at $EDGE_URL"
exec npx vite dev
