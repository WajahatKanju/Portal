#!/usr/bin/env bash
# Local edge: one origin in front of IAM, Platform, Sync and this portal, like production.
# Override any upstream if your services listen elsewhere, e.g.
#   POS_IAM_UPSTREAM=127.0.0.1:9001 npm run dev:edge
set -euo pipefail

if ! command -v caddy >/dev/null 2>&1; then
	echo "caddy is not installed. Install it first (e.g. pkg install caddy, apt install caddy, brew install caddy)." >&2
	exit 1
fi

export POS_EDGE_SITE="${POS_EDGE_SITE:-http://localhost:8080}"
export POS_EDGE_BIND="${POS_EDGE_BIND:-127.0.0.1}"
export POS_PORTAL_UPSTREAM="${POS_PORTAL_UPSTREAM:-127.0.0.1:5173}"
# Defaults for the rest live in the Caddyfile: IAM 8084, Platform 8085, Sync 8081.

echo "[dev:edge] $POS_EDGE_SITE"
echo "[dev:edge]   IAM      ${POS_IAM_UPSTREAM:-127.0.0.1:8084}"
echo "[dev:edge]   Platform ${POS_PLATFORM_UPSTREAM:-127.0.0.1:8085}"
echo "[dev:edge]   Sync     ${POS_SYNC_UPSTREAM:-127.0.0.1:8081}"
echo "[dev:edge]   Portal   $POS_PORTAL_UPSTREAM"
exec caddy run --config deploy/Caddyfile.edge --adapter caddyfile
