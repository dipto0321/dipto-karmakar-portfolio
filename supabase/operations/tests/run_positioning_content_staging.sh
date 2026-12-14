#!/usr/bin/env bash
set -euo pipefail

database_url="${POSITIONING_TEST_DATABASE_URL:?Set this to an isolated local portfolio_positioning_test database}"

python3 - "$database_url" <<'PY'
import sys
from urllib.parse import unquote, urlsplit

target = urlsplit(sys.argv[1])
if target.hostname not in {"localhost", "127.0.0.1", "::1"}:
    raise SystemExit("Refusing a non-local database; use an isolated local test database")
if unquote(target.path.lstrip("/")) != "portfolio_positioning_test":
    raise SystemExit("Database must be named portfolio_positioning_test")
PY

repository_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
backup_directory="$(mktemp -d "${TMPDIR:-/tmp}/positioning-migration-test.XXXXXX")"
trap 'rm -rf "$backup_directory"' EXIT

public_table_count="$(psql -X -v ON_ERROR_STOP=1 "$database_url" -Atc "select count(*) from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'")"
if [[ "$public_table_count" != "0" ]]; then
  echo "Refusing non-empty test database: expected no public tables" >&2
  exit 1
fi

psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/tests/positioning_content_staging.sql"

pg_dump "$database_url" --format=custom \
  --schema=positioning_backup_20261213000001 \
  --file="$backup_directory/positioning-backup.dump"
pg_restore --list "$backup_directory/positioning-backup.dump" >/dev/null
echo "External rollback archive validated"

echo "Checking rollback refuses intervening CMS edits"
psql -X -v ON_ERROR_STOP=1 "$database_url" -c \
  "update public.hero_content set tagline = 'Synthetic intervening CMS edit' where id = 1"
if psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/20261213000001_positioning_content_rollback.sql" \
  >"$backup_directory/rollback-conflict.log" 2>&1; then
  echo "Rollback unexpectedly accepted an intervening CMS edit" >&2
  exit 1
fi
if ! rg -q "CMS rows changed since post-migration snapshot" "$backup_directory/rollback-conflict.log"; then
  cat "$backup_directory/rollback-conflict.log" >&2
  echo "Rollback failed for an unexpected reason" >&2
  exit 1
fi
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/tests/positioning_content_conflict_assertions.sql"

echo "Restoring fixture to post-migration snapshot for successful rollback check"
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/tests/positioning_content_restore_post_snapshot.sql"
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/20261213000001_positioning_content_rollback.sql"
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/tests/positioning_content_rollback_assertions.sql"

echo "Reapplying the positioning migration after rollback"
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/migrations/20261213000001_positioning_content.sql"
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/tests/positioning_content_assertions.sql"
echo "Staging migration, rollback conflict, and re-apply checks passed"
