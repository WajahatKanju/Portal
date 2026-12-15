#!/usr/bin/env bash
# Runs on the VPS. usage: verify-messaging.sh "<label>"
set -uo pipefail
label="${1:-portal release}"
fail() { echo "MESSAGING GATE FAILED: $*" >&2; exit 1; }
ops=/root/pos-ops.sh
[ -f "$ops" ] || fail "missing $ops"

for c in pos-messaging pos-messaging-worker; do
	[ "$(docker inspect -f '{{.State.Running}}' "$c" 2>/dev/null)" = true ] || fail "$c is not running"
done

curl -fsS -m 3 http://127.0.0.1:8083/healthz >/dev/null || fail "messagingapi /healthz not answering"

# Warning only: an old unpaired sender can still log errors while the platform sender is fine.
if docker logs --since 2m pos-messaging-worker 2>&1 | grep -Eqi 'sender not paired|already in use'; then
	echo "WARNING: worker log shows pairing/store errors in the last 2 minutes" >&2
fi

# The real proof: queue a job from the platform number and wait for "sent".
out="$(timeout 120 bash "$ops" smoke "Gate: $label" 2>&1)" || { printf '%s\n' "$out" >&2; fail "smoke job failed"; }
printf '%s\n' "$out"
echo "MESSAGING GATE OK ($label)"
