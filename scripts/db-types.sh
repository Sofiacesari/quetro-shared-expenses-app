#!/usr/bin/env bash
# Regenerates lib/supabase/database.types.ts from a Supabase project's schema.
# Usage: scripts/db-types.sh [project-ref]   (defaults to quetro-dev)
set -euo pipefail
ref="${1:-cotldcypbjduhpimzwyz}"
dir="$(cd "$(dirname "$0")/.." && pwd)"
auth=()
[[ -n "${SUPABASE_ACCESS_TOKEN:-}" ]] && auth=(-H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN")
curl -sS "${auth[@]}" "https://api.supabase.com/v1/projects/$ref/types/typescript?included_schemas=public" |
  python3 -c 'import json,sys; sys.stdout.write("// Generated from the database schema: npm run db:types. Do not edit by hand.\n"+json.load(sys.stdin)["types"])' \
  > "$dir/lib/supabase/database.types.ts"
echo "Updated lib/supabase/database.types.ts"
