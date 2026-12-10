#!/usr/bin/env bash
# Portal + mock sync + mock IAM/Platform edge. Ctrl-C stops what this script started.
# A port that is already busy is assumed to be a mock you started earlier and is left alone.
set -euo pipefail

PIDS=()
cleanup() { for p in "${PIDS[@]:-}"; do kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT

busy() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
start() { # name port command...
	local name=$1 port=$2
	shift 2
	if busy "$port"; then
		echo "[dev] port $port is already in use; assuming $name is already running"
		return
	fi
	"$@" &
	PIDS+=($!)
}

start mock-sync "${MOCK_PORT:-8081}" npx tsx dev/mock-sync/server.ts
start mock-iam "${MOCK_IAM_PORT:-8082}" npx tsx dev/mock-iam/server.ts

export IAM_MOCK_URL="http://127.0.0.1:${MOCK_IAM_PORT:-8082}"
export EDGE_URL="${EDGE_URL:-$IAM_MOCK_URL}"
npx vite dev
