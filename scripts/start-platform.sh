#!/usr/bin/env bash
# Local settings for platformd. Secrets stay in platform/.env and .secrets/.
set -euo pipefail
ROOT="${POS_ROOT:-/data/projects/pos}"
cd "$ROOT/server/platform"

docker compose up -d --wait postgres

set -a
. ./.env
set +a

password="$(node -p 'encodeURIComponent(process.env.PG_PASSWORD)')"
export PLATFORM_DATABASE_URL="postgres://platform:$password@127.0.0.1:5434/platform?sslmode=disable"
export PLATFORM_HTTP_ADDR=127.0.0.1:8085
export PLATFORM_IAM_BASE_URL=http://127.0.0.1:8084
export PLATFORM_SYNC_BASE_URL=http://127.0.0.1:8081
export PLATFORM_SETUP_URL_BASE="http://localhost:${EDGE_PORT:-8090}/setup"

# Platform must present the same key IAM was started with.
key="$(sed -nE 's/^export IAM_SERVICE_KEY=//p' "$ROOT/server/.secrets/start-iam.sh" | tr -d "\"'")"
[ -n "$key" ] && export PLATFORM_IAM_API_KEY="$key"

export PLATFORM_MESSAGING_BASE_URL=http://127.0.0.1:8083
exec go run ./cmd/platformd
