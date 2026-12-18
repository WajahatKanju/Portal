#!/usr/bin/env bash
# Starts IAM, Platform, Sync, the edge and the portal, in that order.
set -uo pipefail

ROOT="${POS_ROOT:-/data/projects/pos}"
PORTAL="$ROOT/server/portal"
RUN="$PORTAL/.dev-stack"
EDGE_PORT="${EDGE_PORT:-8090}" # 8080 belongs to the storefront container
EDGE="http://localhost:$EDGE_PORT"
mkdir -p "$RUN"

up() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

stop() {
  for file in "$RUN"/*.pid; do
    [ -e "$file" ] || continue
    kill -- "-$(cat "$file")" 2>/dev/null && echo "stopped $(basename "$file" .pid)"
    rm -f "$file"
  done
}

# start <name> <port> <dir> <command...>
start() {
  local name=$1 port=$2 dir=$3 pid gone=0
  shift 3
  if up "$port"; then
    echo "- $name: port $port already in use, leaving it alone"
    return
  fi
  echo "- $name: starting"
  (cd "$dir" && exec setsid "$@") >"$RUN/$name.log" 2>&1 </dev/null &
  pid=$!
  echo "$pid" >"$RUN/$name.pid"
  for _ in $(seq 1 180); do
    up "$port" && { echo "  ready on $port"; return; }
    kill -0 "$pid" 2>/dev/null || gone=$((gone + 1))
    [ "$gone" -ge 10 ] && break
    sleep 1
  done
  echo "  FAILED: $name is not listening on $port. Last lines of $RUN/$name.log:"
  tail -n 30 "$RUN/$name.log"
  exit 1
}

if [ "${1:-}" = stop ]; then
  stop
  exit 0
fi

start iam 8084 "$ROOT/server" bash .secrets/start-iam.sh
start messaging 8083 "$PORTAL" node scripts/dev-messaging.mjs
start platform 8085 "$PORTAL" bash scripts/start-platform.sh
start sync 8081 "$ROOT/server/sync" docker compose up -d
start edge "$EDGE_PORT" "$PORTAL" env POS_EDGE_SITE="$EDGE" bash scripts/dev-edge.sh
start portal 5173 "$PORTAL" env -u IAM_MOCK_URL EDGE_URL="$EDGE" \
  npx vite dev --host 127.0.0.1 --port 5173 --strictPort

echo
echo "Ready: $EDGE/login"
echo "Logs:  $RUN/"
echo "Stop:  npm run dev:stack -- stop"
