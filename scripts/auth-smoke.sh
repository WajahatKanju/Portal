#!/usr/bin/env bash
# Needs `npm run dev` running in another terminal. Mock mode: code is 123456.
O="${1:-http://localhost:5173}"
J='content-type: application/json'
JAR="$(mktemp)"
req() { echo "--- $1"; shift; curl -s -w '\n[HTTP %{http_code}]\n' "$@"; }

req "send-code (expect 200)"        -c "$JAR" -X POST "$O/v1/auth/send-code"   -H "Origin: $O" -H "$J" -d '{"phone":"0300 1234567"}'
req "resend at once (expect 429)"   -c "$JAR" -X POST "$O/v1/auth/send-code"   -H "Origin: $O" -H "$J" -d '{"phone":"0300 1234567"}'
req "wrong code (expect 401)"       -c "$JAR" -X POST "$O/v1/auth/verify-code" -H "Origin: $O" -H "$J" -d '{"phone":"+923001234567","code":"000000"}'
req "right code (expect 200)"       -c "$JAR" -X POST "$O/v1/auth/verify-code" -H "Origin: $O" -H "$J" -d '{"phone":"+923001234567","code":"123456"}'
req "session (expect 200)"          -b "$JAR" "$O/v1/auth/session"
req "bad origin (expect 403)"       -X POST "$O/v1/auth/logout" -H "Origin: http://evil.example"
req "logout (expect 200)"           -b "$JAR" -c "$JAR" -X POST "$O/v1/auth/logout" -H "Origin: $O"
req "session after logout (expect 401)" -b "$JAR" "$O/v1/auth/session"
rm -f "$JAR"
