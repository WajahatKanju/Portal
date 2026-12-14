#!/usr/bin/env bash
set -euo pipefail

# Portal production deploy script.
# Runs on the VPS after a push to main. Pulls latest, rebuilds the Docker image,
# restarts the portal container, and ensures Caddy is proxying
# portal.wajahatkanju.com -> 127.0.0.1:3000.
#
# Requires: a production .env in the portal directory (PUBLIC_SYNC_URL, EDGE_URL,
# ORIGIN, SESSION_SECRET, AUTH_MODE). PUBLIC_SYNC_URL is baked in at build time;
# EDGE_URL/ORIGIN/SESSION_SECRET/AUTH_MODE are passed at runtime.

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

echo "[deploy] fetching origin"
git fetch origin
git checkout main
git pull --ff-only origin main

# Load production env for the build arg.
if [[ ! -f .env ]]; then
  echo "[deploy] ERROR: .env not found at $REPO_DIR/.env" >&2
  exit 1
fi
# shellcheck disable=SC1090
set -a; . .env; set +a

if [[ -z "${PUBLIC_SYNC_URL:-}" ]]; then
  echo "[deploy] ERROR: PUBLIC_SYNC_URL not set in .env" >&2
  exit 1
fi

echo "[deploy] building docker image (PUBLIC_SYNC_URL=$PUBLIC_SYNC_URL)"
docker build -t portal:latest --build-arg PUBLIC_SYNC_URL="$PUBLIC_SYNC_URL" .

echo "[deploy] stopping existing portal container"
docker stop portal-app 2>/dev/null || true
docker rm portal-app 2>/dev/null || true

echo "[deploy] starting portal container on 0.0.0.0:3000"
docker run -d --name portal-app --restart unless-stopped \
  -p 3000:3000 \
  --env-file .env \
  portal:latest

echo "[deploy] ensuring Caddy reverse proxy for portal.wajahatkanju.com"
if docker ps --format '{{.Names}}' | grep -q '^caddy-portal$'; then
  docker restart caddy-portal 2>/dev/null || true
else
  docker rm caddy-portal 2>/dev/null || true
  docker run -d --name caddy-portal --restart unless-stopped \
    --add-host host.docker.internal:host-gateway \
    -p 80:80 -p 443:443 \
    -v "$REPO_DIR/deploy/Caddyfile.portal:/etc/caddy/Caddyfile:ro" \
    caddy:latest
fi

echo "[deploy] waiting for portal to become healthy"
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3000/ >/dev/null 2>&1; then
    echo "[deploy] portal is up"
    exit 0
  fi
  sleep 1
done

echo "[deploy] ERROR: portal did not become healthy" >&2
docker logs portal-app --tail 30 >&2 || true
exit 1
