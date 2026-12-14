#!/usr/bin/env bash
set -euo pipefail

database_url="${SECURE_INQUIRY_TEST_DATABASE_URL:?Set this to an isolated local portfolio_secure_inquiry_test database}"

python3 - "$database_url" <<'PY'
import sys
from urllib.parse import unquote, urlsplit

target = urlsplit(sys.argv[1])
if target.hostname not in {"localhost", "127.0.0.1", "::1"}:
    raise SystemExit("Refusing a non-local database; use an isolated local test database")
if unquote(target.path.lstrip("/")) != "portfolio_secure_inquiry_test":
    raise SystemExit("Database must be named portfolio_secure_inquiry_test")
PY

repository_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
backup_directory="$(mktemp -d "${TMPDIR:-/tmp}/secure-inquiry-test.XXXXXX")"
trap 'rm -rf "$backup_directory"' EXIT

public_table_count="$(psql -X -v ON_ERROR_STOP=1 "$database_url" -Atc "select count(*) from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'")"
if [[ "$public_table_count" != "0" ]]; then
  echo "Refusing non-empty test database: expected no public tables" >&2
  exit 1
fi

psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/tests/client_inquiry_test_roles.sql"
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/tests/positioning_content_staging.sql"
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/migrations/20261214000001_secure_client_inquiries.sql"
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/tests/client_inquiry_security.sql"

echo "Checking rollback preserves existing inquiries"
if psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/20261214000001_secure_client_inquiries_rollback.sql" \
  >"$backup_directory/rollback-retained-data.log" 2>&1; then
  echo "Rollback unexpectedly removed retained synthetic inquiries" >&2
  exit 1
fi
if ! rg -q "Client inquiries exist; refusing destructive rollback" "$backup_directory/rollback-retained-data.log"; then
  cat "$backup_directory/rollback-retained-data.log" >&2
  echo "Rollback failed for an unexpected reason" >&2
  exit 1
fi
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/tests/client_inquiry_retained_data_assertion.sql"

psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -c "delete from public.client_inquiries; delete from public.client_inquiry_rate_limits"
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/20261214000001_secure_client_inquiries_rollback.sql"

echo "Secure inquiry storage, privilege, validation, idempotency, rate limit, retention, and rollback checks passed"
