#!/usr/bin/env bash
# Shared release gate. Runs ON the VPS. usage: gate.sh "<label>"
# 1) every service reachable through the edge (IAM, Platform, Sync, Messaging owner surface, Portal)
# 2) a real WhatsApp message from the platform number must reach sent/delivered
set -uo pipefail
label="${1:-release}"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
edge="${EDGE_URL:-https://portal.wajahatkanju.com}"
echo "[gate] $label: checking services"
bash "$here/verify-services.sh" "$edge" "${LOCAL_PORTAL_URL:-http://127.0.0.1:3000}" \
  || { echo "GATE FAILED: services check ($label)" >&2; exit 1; }
echo "[gate] $label: sending test message"
bash "$here/verify-messaging.sh" "$label" \
  || { echo "GATE FAILED: message send ($label)" >&2; exit 1; }
echo "GATE OK ($label)"
