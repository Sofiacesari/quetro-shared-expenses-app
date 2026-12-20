#!/usr/bin/env bash
# Runs the database tests against a Supabase project. Every test runs inside a transaction that is
# rolled back, so no data is kept. Use the dev project, never production.
#
# Usage: scripts/db-test.sh <project-ref> [crosscheck-seeds...]
#   - supabase/tests/database.test.sql: rules, permissions and access policies
#   - supabase/tests/crosscheck.ts: random actions, database vs lib/money/ledger.ts (default 3 seeds)
# Needs a Supabase access token: SUPABASE_ACCESS_TOKEN, or one injected by your network proxy.
set -euo pipefail
ref="${1:?usage: scripts/db-test.sh <project-ref> [seeds...]}"
shift
seeds=("$@")
[[ ${#seeds[@]} -eq 0 ]] && seeds=(1 2 3)
dir="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
auth=()
[[ -n "${SUPABASE_ACCESS_TOKEN:-}" ]] && auth=(-H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN")

run() { # name, test file
  { echo "begin;"; cat "$dir/supabase/tests/helpers.sql" "$2"
    echo "select coalesce((select json_agg(json_build_object('failed', label, 'info', info) order by n) from qt.results where not pass),"
    echo "  json_build_array(json_build_object('all passed', (select count(*) from qt.results)))) as result;"
    echo "rollback;"; } > "$tmp/run.sql"
  python3 -c 'import json,sys; print(json.dumps({"query": open(sys.argv[1]).read()}))' "$tmp/run.sql" > "$tmp/body.json"
  local out
  out="$(curl -sS -X POST "https://api.supabase.com/v1/projects/$ref/database/query" \
    -H "Content-Type: application/json" "${auth[@]}" --data @"$tmp/body.json")"
  if grep -q '"all passed"' <<<"$out"; then
    echo "✓ $1: $(python3 -c 'import json,sys; print(json.load(sys.stdin)[0]["result"][0]["all passed"])' <<<"$out") checks passed"
  else
    echo "✗ $1"; python3 -m json.tool <<<"$out" | head -60; return 1
  fi
}

status=0
run "database rules" "$dir/supabase/tests/database.test.sql" || status=1
for seed in "${seeds[@]}"; do
  (cd "$dir" && npx --yes tsx supabase/tests/crosscheck.ts "$seed" 400) > "$tmp/cross.sql"
  run "crosscheck seed $seed" "$tmp/cross.sql" || status=1
done
exit $status
