#!/usr/bin/env bash
# `npm run dev`: the portal plus everything it needs, with nothing to start by hand.
#   mock sync         the Sync stand-in (dev tools, sync badge)
#   mock IAM/Platform sign-in, shops, and the supermarket demo data
# For each one: if the usual port already holds OUR mock it is reused; if it holds something else
# (for example the real Sync container on :8081) the mock moves to the next free port and the portal
# is pointed at it. Nothing is started that is not needed, and everything this script started is
# stopped when it ends. Set MOCK_HISTORY=0 for the small fixed demo data.
set -uo pipefail
cd "$(dirname "$0")/.."

set -m # each background job gets its own process group, so cleanup reaches tsx's children too
PGIDS=()
cleanup() {
	trap - EXIT INT TERM
	for g in "${PGIDS[@]:-}"; do [ -n "$g" ] && kill -- "-$g" 2>/dev/null || true; done
	exit 0
}
trap cleanup EXIT INT TERM

busy() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
free_port() { local p=$1; while busy "$p"; do p=$((p + 1)); done; echo "$p"; }
identity() { curl -fsS -m 2 "http://127.0.0.1:$1/__mock/id" 2>/dev/null | sed -n 's/.*"mock":"\([a-z]*\)".*/\1/p'; }
wait_for() { # name port
	for _ in $(seq 1 100); do busy "$2" && return 0; sleep 0.2; done
	echo "[dev] $1 did not come up on :$2" >&2
	exit 1
}

# start_mock <kind> <preferred-port> <port-env-name> <script> -> sets MOCK_RESULT to the port in use
start_mock() {
	local kind=$1 port=$2 envname=$3 script=$4
	if busy "$port"; then
		if [ "$(identity "$port")" = "$kind" ]; then
			echo "[dev] reusing the $kind mock already on :$port"
			MOCK_RESULT=$port
			return
		fi
		local moved
		moved=$(free_port $((port + 100)))
		echo "[dev] :$port is held by something else (not the $kind mock); starting the $kind mock on :$moved"
		port=$moved
	else
		echo "[dev] starting the $kind mock on :$port"
	fi
	# `tsx watch` restarts the mock when its code changes, so an edit never leaves a stale mock behind
	# (a mock restart resets its demo data, which is what you want while developing it).
	env "$envname=$port" MOCK_ALLOWED_ORIGINS="$ALLOWED" "./node_modules/.bin/tsx" watch --clear-screen=false "$script" &
	PGIDS+=($!)
	wait_for "$kind mock" "$port"
	MOCK_RESULT=$port
}

PORTAL_PORT=$(free_port "${PORTAL_PORT:-5173}")
ALLOWED="http://localhost:$PORTAL_PORT,http://127.0.0.1:$PORTAL_PORT"

start_mock sync "${MOCK_PORT:-8081}" MOCK_PORT dev/mock-sync/server.ts
SYNC_PORT=$MOCK_RESULT
start_mock iam "${MOCK_IAM_PORT:-8082}" MOCK_IAM_PORT dev/mock-iam/server.ts
IAM_PORT=$MOCK_RESULT

export PUBLIC_SYNC_URL="http://localhost:$SYNC_PORT"
export IAM_MOCK_URL="http://127.0.0.1:$IAM_PORT"
export EDGE_URL="${EDGE_URL:-$IAM_MOCK_URL}"

echo
echo "[dev] portal    http://localhost:$PORTAL_PORT"
echo "[dev] sign in   +923451234567  password correct-horse  authenticator code 123456  (the supermarket chain)"
echo
# Vite runs as a tracked job too, so Ctrl-C or a plain `kill` always reaches the cleanup above
# (bash would otherwise hold the trap until a foreground Vite had already exited).
# shellcheck disable=SC2086
./node_modules/.bin/vite dev --port "$PORTAL_PORT" --strictPort ${VITE_EXTRA_ARGS:-} &
VITE=$!
PGIDS+=($VITE)
wait "$VITE"
