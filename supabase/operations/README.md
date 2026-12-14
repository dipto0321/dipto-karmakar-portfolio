# CMS content migration runbook

The `20261213000001_positioning_content.sql` migration updates only known CMS rows. It depends on the portfolio schema and the content baseline from `20261212000001_engineering_showcase.sql`. It changes no tables, columns, indexes, grants, or RLS policies. Follow the [Supabase migration deployment guide](https://supabase.com/docs/guides/deployment/database-migrations) for migration history and remote application behavior.

## Prerequisites and staging order

1. Confirm the target is the dedicated staging project by checking its project reference and database host. Do not use production credentials for this validation.
2. Check migration history with `supabase migration list --remote=<staging-ref>`. This syntax was verified against the installed Supabase CLI 3.6.0. The `20261212000001` showcase migration must be applied before the positioning migration. Reconcile any other pending or out-of-order migrations first.
3. If the showcase migration is not applied, check out `main` and apply/verify it on staging first. Then return to this branch. Take the backup below after that baseline is present.
4. Confirm `20261213000001_positioning_content.sql` is the only pending migration. The migration includes preflight checks for the required CMS rows, the showcase `status` and `case_study` columns, and the portfolio project. It aborts before changing data if the baseline is missing.

Supabase migration files are ordered by timestamp. The showcase data and project schema must therefore be present before this content migration runs. The migration is transactional.

## Backup

Run these commands against staging only. Keep the archive in an access-controlled location outside this repository; it contains the previous public portfolio copy.

```sh
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/operations/20261213000001_positioning_content_backup.sql

pg_dump "$STAGING_DATABASE_URL" --format=custom \
  --schema=positioning_backup_20261213000001 \
  --file="$STAGING_BACKUP_FILE"
```

The pre-migration snapshot script checks that it captured the hero row, About row, all nine affected experience rows, and at least one portfolio row. It creates a non-public rollback schema and refuses to overwrite an existing snapshot. Export the pre-migration snapshot before applying the migration; keep it access-controlled outside this repository.

## Apply and verify on staging

Pause CMS editing for the migration and post-snapshot window. Run `supabase migration list --remote=<staging-ref>` again. Review the `supabase db push --dry-run --remote=<staging-ref>` output and stop if it includes anything beyond the approved positioning migration. These command forms were checked with Supabase CLI 3.6.0. With the showcase baseline already applied, run:

```sh
supabase migration up --remote=<staging-ref> --yes
```

Immediately after success, before resuming CMS writes, capture and validate the post-migration snapshot:

```sh
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/operations/20261213000001_positioning_content_post_snapshot.sql
pg_dump "$STAGING_DATABASE_URL" --format=custom \
  --schema=positioning_backup_20261213000001 \
  --file="$STAGING_POST_BACKUP_FILE"
```

This records the expected migrated values. Rollback compares every affected field with this snapshot and refuses to proceed if CMS content changed since capture. It also locks the affected rows and checks row completeness inside the same transaction as restore, so an intervening edit cannot be silently overwritten during rollback. If a conflict is reported, stop and reconcile the changed content with the owner; do not bypass the guard. Resume CMS editing after the post-snapshot and archive are verified.

Verify the migrated titles, retained career row count, condensed older impact arrays, and portfolio `sort_order = 99` with read-only SQL. Then build the preview using the staging Supabase URL/key. The homepage and Recruiter View are prerendered by `next build`, so the CMS update must precede that build; check the generated preview for the new hero/About copy, all career headings, four map domains, and both project/client paths. Confirm résumé download and contact links still work.

## Rollback

If staging verification fails, restore the captured row values before rebuilding the previous application revision:

```sh
psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/operations/20261213000001_positioning_content_rollback.sql
supabase migration repair 20261213000001 --status reverted --remote=<staging-ref> --yes
```

The installed CLI 3.6.0 supports `--remote` on list, up, repair, and dry-run push; the remote history repair uses a version argument plus `--status reverted`. Run the row-level rollback first; only repair migration history after it succeeds. The rollback restores only the columns touched by this migration from the pre-migration snapshot and leaves other CMS rows and project rows alone. Verify the restored hero/About/experience/project fields, then build the previous application revision against staging. Keep both snapshots until rollback or release verification is complete; remove their schema after the owner accepts the staging result. If an external archive is needed to recover the staging database, restore it into the same database before running the row-level rollback.

Do not apply this migration to production as part of PR #21. Production release gates are: owner approval; verified production backup and migration history; successful migration, snapshot, rollback-conflict, and preview checks on hosted Supabase staging; and staging validation against PostgreSQL 17, matching `supabase/config.toml`. The current synthetic database check used PostgreSQL 18.7 and does not satisfy either gate. Apply the migration before the production build/prerender, following the same verified ordering.

## Isolated migration test

`tests/run_positioning_content_staging.sh` uses synthetic fixture rows and refuses remote hosts, a database name other than `portfolio_positioning_test`, or a non-empty `public` schema. It applies the showcase migration, snapshots before and after the positioning migration, verifies that rollback refuses an intervening CMS edit without overwriting it, restores the fixture to the post-migration snapshot, then checks successful rollback and re-application.

## Increment 02: secure client inquiries

`20261214000001_secure_client_inquiries.sql` follows the showcase migration and the positioning-content migration. Before release, verify the target history and deploy all approved pending migrations in order. The PR #21 gates remain in force: hosted Supabase staging validation on PostgreSQL 17, snapshot/rollback checks for the positioning migration, and preview validation after database migrations and before build-time prerendering. This increment adds its own hosted staging verification gate. Do not use production credentials or data in the synthetic harness.

### Data boundary and abuse controls

- The `client_inquiries` and `client_inquiry_rate_limits` tables have RLS enabled and no table privileges for `anon`, `authenticated`, or `service_role`. The server-only writer uses a Supabase secret key (legacy server-only `SUPABASE_SERVICE_ROLE_KEY` is also recognized) to execute only the two granted RPC functions. The table has no public read endpoint.
- The route validates every field, bounds the request body, checks same-origin requests, requires explicit consent, and uses a hidden honeypot. It HMACs Vercel's platform-overwritten `x-forwarded-for` value before storing a per-IP rate-limit bucket. The SQL RPC atomically permits five new inquiries per IP per hour. If deployment moves behind another proxy, verify its trusted client-IP header before relying on this limiter.
- The form sends a stable idempotency key for retries. PostgreSQL rejects reuse with changed content. Resend receives the same key so a retry does not send a duplicate email during the provider's idempotency window. Automatic notification retries stop after 23 hours; later uncertain deliveries stay available for manual owner recovery rather than risking a duplicate after the provider's 24-hour idempotency window. Raw inquiry data and provider responses are not written to application logs. No AI or model APIs are used.
- Consent states that submitted data is stored privately, used to respond, and may be processed by the notification email provider. The form always retains a direct `mailto:` path. Storage success is retained even if email notification is unavailable; the delivery state and safe failure category remain in the private database for owner recovery.

### Retention, notification and costs

Inquiry rows expire 180 days after submission; HMACed rate-limit buckets expire after two days. On each hosted project, enable Supabase Cron (`pg_cron`) and schedule the purge function once, after verifying its job status:

```sql
select cron.schedule(
  'purge-expired-client-inquiries',
  '17 3 * * *',
  'select public.purge_expired_client_inquiries();'
);
```

Keep the inquiry notification configuration server-only: `RESEND_API_KEY`, `INQUIRY_NOTIFICATION_FROM`, and `INQUIRY_NOTIFICATION_TO`. Verify the sending domain with the provider. Missing notification settings do not discard stored inquiries; the form tells the sender to contact Dipto directly, and an owner can inspect pending/failed records in the private Supabase dashboard. Resend's current Free tier lists $0/month, 3,000 emails/month and a 100/day cap; recheck current limits before enabling delivery. No dependency, separate rate-limit service, AI provider, or paid infrastructure is added by this increment. [Resend pricing](https://resend.com/pricing) · [Supabase Cron](https://supabase.com/docs/guides/cron).

### Staging, backup and rollback

Validate only on the hosted staging Supabase project, with PostgreSQL 17 and the previous positioning migration gates satisfied. Back up the database before applying migrations. Apply the migration after the approved prior migrations, then preview the application with staging-only Supabase values. Test persistence with synthetic inquiry data and mock email; do not send from CI or use real contacts. Confirm RLS/grants, consent, rate limiting, idempotency, retention scheduling, no public lead reads, the accessible form states, email fallback, and notification recovery.

For rollback, run `20261214000001_secure_client_inquiries_rollback.sql` before repairing migration history. It refuses to drop the inquiry schema when any lead remains and removes the named retention job when `pg_cron` is enabled. Export and retain any submitted lead records before considering a separately owner-approved data deletion. If the safe rollback succeeds, repair only this migration with the installed Supabase CLI syntax:

```sh
supabase migration repair 20261214000001 --status reverted --remote=<staging-ref> --yes
```

The isolated `tests/run_secure_inquiry_staging.sh` harness requires a local database named `portfolio_secure_inquiry_test`, rejects remote hosts and non-empty public schemas, creates only synthetic rows/roles, and tests the migration chain, grants, write RPCs, idempotency, rate limiting, expiry, data-preserving rollback refusal and empty rollback. It does not submit through production or send email.

Do not apply either pending content/inquiry migrations to production or deploy as part of this increment. Production remains gated on explicit owner approval, verified backups/history, PostgreSQL 17 and hosted Supabase staging validation for both migrations, preview checks against migrated staging content, and the migration-before-build/prerender sequence.
