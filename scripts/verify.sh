#!/usr/bin/env bash
# Every check for the portal: unit, types, build, end-to-end, accessibility, visual.
# Optional smoke test of a running portal: BASE_URL=http://localhost:5173 bash scripts/verify.sh
set -euo pipefail
cd "$(dirname "$0")/.."

step() { printf '\n== %s ==\n' "$1"; }

step "Unit tests"
npm run test
step "Type check"
npm run check
step "Production build"
npm run build

if ! compgen -G 'e2e/visual.spec.ts-snapshots/*.png' >/dev/null; then
	step "Visual baselines (first run: open the PNGs and check them by eye)"
	npx playwright test e2e/visual.spec.ts --update-snapshots
fi
step "End-to-end, accessibility and visual tests"
npm run test:e2e

if [[ -n ${BASE_URL:-} ]]; then
	step "Smoke test: $BASE_URL"
	for path in shops dashboard; do
		got=$(curl -sS -o /dev/null -w '%{http_code} %{redirect_url}' "$BASE_URL/$path")
		echo "/$path -> $got"
		[[ $got == "303 "*"/login?next=%2F$path" ]] || { echo "Signed-out /$path should go to login" >&2; exit 1; }
	done
fi

printf '\nAll checks passed.\n'
