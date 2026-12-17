#!/usr/bin/env bash
# Usage : DATABASE_URL=postgres://... npm run test:db   (base VIDE et jetable)
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${DATABASE_URL:?Définissez DATABASE_URL vers une base de test vide}"
for f in tests/db/stubs.sql supabase/migrations/*.sql tests/db/rls.sql tests/db/personal_todos.sql; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -o /dev/null -f "$f"
done
echo "Tests de sécurité réussis."
