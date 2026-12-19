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
  -f "$repository_root/supabase/migrations/20261217000001_inquiry_guards.sql" \
  -f "$repository_root/supabase/operations/tests/client_inquiry_security.sql"

echo "Checking concurrent notification claims serialize to one active worker"
inquiry_id="$(psql -X -v ON_ERROR_STOP=1 "$database_url" -At \
  -f "$repository_root/supabase/operations/tests/client_inquiry_concurrency_seed.sql")"
psql -X -v ON_ERROR_STOP=1 -A -t -F '|' "$database_url" \
  -c "begin; select * from public.claim_client_inquiry_delivery_v2('$inquiry_id', '81e3cffc-7ae5-49c2-a4c1-9705c8a5cf21'); select pg_sleep(0.5); commit" \
  >"$backup_directory/claim-first.log" &
first_claim_pid=$!
psql -X -v ON_ERROR_STOP=1 -A -t -F '|' "$database_url" \
  -c "begin; select * from public.claim_client_inquiry_delivery_v2('$inquiry_id', '91e3cffc-7ae5-49c2-a4c1-9705c8a5cf21'); select pg_sleep(0.5); commit" \
  >"$backup_directory/claim-second.log" &
second_claim_pid=$!
wait "$first_claim_pid"
wait "$second_claim_pid"
claimed_count="$(rg -c '^t\|sending$' "$backup_directory/claim-first.log" "$backup_directory/claim-second.log" | awk -F: '{sum += $NF} END {print sum + 0}')"
rejected_count="$(rg -c '^f\|sending$' "$backup_directory/claim-first.log" "$backup_directory/claim-second.log" | awk -F: '{sum += $NF} END {print sum + 0}')"
if [[ "$claimed_count" != "1" || "$rejected_count" != "1" ]]; then
  cat "$backup_directory/claim-first.log" "$backup_directory/claim-second.log" >&2
  echo "Expected one notification lease claimant and one concurrent observer" >&2
  exit 1
fi

echo "Checking distinct clients racing for the last global submission"
psql -X -v ON_ERROR_STOP=1 "$database_url" -c "update public.inquiry_guard set submissions=array_fill(now(),array[99])"
for client in a b; do
  psql -X -v ON_ERROR_STOP=1 "$database_url" -At \
    -c "begin; select was_created from public.submit_client_inquiry_v2(gen_random_uuid(),'Synthetic Client','race@example.test','other','Synthetic submission for global quota testing.',null,null,null,true,repeat('$client',64)); select pg_sleep(0.3); commit" \
    >"$backup_directory/$client.log" 2>&1 &
  if [[ "$client" == a ]]; then first=$!; else second=$!; fi
done
wait "$first" || grep -q INQUIRY_GLOBAL_LIMIT "$backup_directory/a.log"
wait "$second" || grep -q INQUIRY_GLOBAL_LIMIT "$backup_directory/b.log"
[[ "$(grep -h '^t$' "$backup_directory"/{a,b}.log | wc -l)" -eq 1 ]]
psql -X -v ON_ERROR_STOP=1 "$database_url" \
  -f "$repository_root/supabase/operations/tests/client_inquiry_limits.sql" \
  -f "$repository_root/supabase/operations/tests/inquiry_admin_auth_fixture.sql" \
  -f "$repository_root/supabase/migrations/20261219000001_private_inquiry_inbox.sql" \
  -f "$repository_root/supabase/operations/tests/inquiry_admin_security.sql" \
  -f "$repository_root/supabase/operations/20261219000001_private_inquiry_inbox_rollback.sql" \
  -f "$repository_root/supabase/operations/20261217000001_inquiry_guards_rollback.sql"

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
