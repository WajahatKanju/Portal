#!/usr/bin/env bash
set -euo pipefail

# Verifies that Portal and every upstream service it depends on (IAM, Platform,
# Sync, and Messaging's owner surface) are reachable through the edge and not
# falling through to SvelteKit 404s or returning 5xx/unavailable errors.
#
# Usage:
#   deploy/verify-services.sh [EDGE_BASE_URL] [LOCAL_PORTAL_URL]

EDGE_BASE_URL="${1:-${EDGE_BASE_URL:-https://portal.wajahatkanju.com}}"
EDGE_BASE_URL="${EDGE_BASE_URL%/}"
LOCAL_PORTAL_URL="${2:-${LOCAL_PORTAL_URL:-}}"
TIMEOUT="${VERIFY_TIMEOUT:-8}"

failures=0

fail() {
	echo "[verify] FAIL: $1" >&2
	failures=$((failures + 1))
}

pass() {
	echo "[verify] OK: $1"
}

# Fetch status, whether x-sveltekit-page header is present, and body.
probe() {
	local url="$1"
	local hdr_file body_file status has_sk body
	hdr_file="$(mktemp)"
	body_file="$(mktemp)"
	if ! status="$(curl -sS -o "$body_file" -D "$hdr_file" -w '%{http_code}' --max-time "$TIMEOUT" "$url")"; then
		rm -f "$hdr_file" "$body_file"
		PROBE_STATUS="000"
		PROBE_SVELTEKIT="no"
		PROBE_BODY=""
		return 1
	fi
	if grep -iq '^x-sveltekit-page:' "$hdr_file"; then
		PROBE_SVELTEKIT="yes"
	else
		PROBE_SVELTEKIT="no"
	fi
	PROBE_STATUS="$status"
	PROBE_BODY="$(cat "$body_file")"
	rm -f "$hdr_file" "$body_file"
	return 0
}

check_portal_public() {
	local path="$1"
	local url="${EDGE_BASE_URL}${path}"
	if ! probe "$url"; then
		fail "Portal public route $url unreachable"
		return
	fi
	if [ "$PROBE_STATUS" != "200" ]; then
		fail "Portal public route $url returned HTTP $PROBE_STATUS (expected 200)"
		return
	fi
	pass "Portal public $path -> $PROBE_STATUS"
}

check_portal_protected() {
	local path="$1"
	local url="${EDGE_BASE_URL}${path}"
	if ! probe "$url"; then
		fail "Portal protected route $url unreachable"
		return
	fi
	case "$PROBE_STATUS" in
		200|302|303|307|308)
			pass "Portal protected $path -> $PROBE_STATUS"
			;;
		*)
			fail "Portal protected route $url returned HTTP $PROBE_STATUS (expected 200 or 302/303 redirect)"
			;;
	esac
}

check_backend() {
	local service="$1"
	local path="$2"
	local expected_statuses="$3"
	local expected_substr="${4:-}"
	local url="${EDGE_BASE_URL}${path}"

	if ! probe "$url"; then
		fail "$service ($url) unreachable"
		return
	fi
	if [ "$PROBE_SVELTEKIT" = "yes" ]; then
		fail "$service ($url) fell through to SvelteKit (HTTP $PROBE_STATUS, x-sveltekit-page present) — check edge Caddy routing"
		return
	fi
	local matched=false
	local code
	for code in $expected_statuses; do
		if [ "$PROBE_STATUS" = "$code" ]; then
			matched=true
			break
		fi
	done
	if [ "$matched" != true ]; then
		fail "$service ($url) returned HTTP $PROBE_STATUS (expected one of: $expected_statuses)"
		return
	fi
	if [ -n "$expected_substr" ] && [[ "$PROBE_BODY" != *"$expected_substr"* ]]; then
		fail "$service ($url) returned HTTP $PROBE_STATUS but body did not contain '$expected_substr'"
		return
	fi
	pass "$service $path -> $PROBE_STATUS"
}

if [ -n "$LOCAL_PORTAL_URL" ]; then
	LOCAL_PORTAL_URL="${LOCAL_PORTAL_URL%/}"
	if ! probe "${LOCAL_PORTAL_URL}/"; then
		fail "Local portal (${LOCAL_PORTAL_URL}/) unreachable"
	elif [ "$PROBE_STATUS" != "200" ]; then
		fail "Local portal (${LOCAL_PORTAL_URL}/) returned HTTP $PROBE_STATUS (expected 200)"
	else
		pass "Local portal ${LOCAL_PORTAL_URL}/ -> $PROBE_STATUS"
	fi
fi

# 1. Portal public & protected routes
for path in / /login /register /recover /docs; do
	check_portal_public "$path"
done

for path in /shops /inventory /messages /account /create-storefront; do
	check_portal_protected "$path"
done

# 2. IAM service
check_backend "IAM" "/v1/sessions/current" "200 401"

# 3. Platform service (direct /readyz + forward_auth-protected /v1/tenants/*)
check_backend "Platform" "/readyz" "200" "ready"
check_backend "Platform" "/v1/tenants/00000000-0000-0000-0000-000000000000" "200 401 403"
check_backend "Platform WhatsApp" "/v1/tenants/00000000-0000-0000-0000-000000000000/whatsapp" "200 401 403"

# 4. Sync service (/healthz + /v1/sync/monitor/scope)
check_backend "Sync" "/healthz" "200" "ok"
check_backend "Sync" "/v1/sync/monitor/scope?shop=00000000-0000-0000-0000-000000000000" "200 401 403"

# 5. Messaging service (owner surface through edge forward_auth)
check_backend "Messaging" "/v1/owner/senders" "200 401 403"
check_backend "Messaging" "/v1/owner/messages/00000000-0000-0000-0000-000000000000" "200 401 403"

if [ "$failures" -gt 0 ]; then
	echo "[verify] FAILED: $failures check(s) failed against $EDGE_BASE_URL" >&2
	exit 1
fi

echo "[verify] ALL CHECKS PASSED against $EDGE_BASE_URL"
