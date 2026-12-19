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

- The `client_inquiries` and `client_inquiry_rate_limits` tables have RLS enabled and no table privileges for `anon`, `authenticated`, or `service_role`. The server-only writer uses a Supabase secret key (legacy server-only `SUPABASE_SERVICE_ROLE_KEY` is also recognized) to execute the submission, claim and completion functions. The table has no public read endpoint.
- The route validates every field, bounds the request body, checks same-origin requests, requires explicit consent, and uses a hidden honeypot. Only in a Vercel deployment does it trust `x-forwarded-for`, which Vercel documents as the client's public IP and overwrites to prevent spoofing. It accepts exactly one syntactically valid IP and normalizes IPv6; missing, malformed, or comma-separated values fail closed. Local development uses a fixed loopback identity. Production outside Vercel fails closed until an explicitly trusted proxy integration is implemented and verified; never use an arbitrary forwarded-header list.
- The form sends a stable idempotency key for retries. PostgreSQL rejects reuse with changed content. An atomic SQL claim grants one active notification lease; completion requires that lease token, and a stale worker cannot overwrite a sent result. Only explicit provider rejections are retryable. Timeouts, network errors, and provider 5xx responses become `unknown` and are not retried automatically. Expired `sending` claims also require owner reconciliation. Raw inquiry data and provider responses are not written to application logs. No AI or model APIs are used.
- Consent states that submitted data is stored privately, used to respond, and may be processed by the notification email provider. The form always retains a direct `mailto:` path. Storage success is retained even if email notification is unavailable; the delivery state and safe failure category remain in the private database for owner recovery.

### Retention, notification and costs

Inquiry rows expire 180 days after submission; HMACed rate-limit buckets expire after two days. **Retention scheduling and execution are production release gates.** On the hosted staging project, enable Supabase Cron (`pg_cron`) and schedule the purge function once, after verifying its job status:

```sql
select cron.schedule(
  'purge-expired-client-inquiries',
  '17 3 * * *',
  'select public.purge_expired_client_inquiries();'
);
```

Keep the inquiry notification configuration server-only: `RESEND_API_KEY`, `INQUIRY_NOTIFICATION_FROM`, and `INQUIRY_NOTIFICATION_TO`. Verify the sending domain with the provider. Missing notification settings do not discard stored inquiries. An owner can inspect pending/failed/unknown records in the Supabase Dashboard SQL Editor, which must be used only with the project-owner connection:

```sql
select id, created_at, name, email, service, delivery_status,
       delivery_attempts, delivery_failure_code, idempotency_key
from public.client_inquiries
where delivery_status in ('pending', 'sending', 'failed', 'unknown', 'not_configured')
order by created_at desc;
```

Treat those query results as private lead data. For `sending` or `unknown`, first check provider activity for the recipient, subject, and submission time. If delivery is confirmed, reconcile it with `select public.owner_reconcile_client_inquiry_delivery('<inquiry-id>', 'confirmed_delivered');`. If no notification was delivered or notification is unavailable, reply to the sender using the stored email from the owner's mail account, then record that follow-up with `select public.owner_reconcile_client_inquiry_delivery('<inquiry-id>', 'owner_followed_up');`. This owner-only function is executable by the database owner role only; it is not exposed to `anon`, `authenticated`, or `service_role`. It records resolution without deleting the inquiry or automatically retrying an ambiguous provider request. The sender-facing fallback asks them to wait before emailing again and gives a next-business-day threshold.

### Increment 02.1b inquiry controls

Public intake and email have separate disabled release gates in the route. Credentials alone cannot enable them. Keep direct email available. Require owner approval, commercially eligible hosting, verified free provider terms and the staging checks below before changing either gate. Use server variables `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`. Only the site key may reach the browser. Verify the configured hostname and action `inquiry` against Siteverify. Use fresh tokens for retries. There are no automatic client emails.

Back up and check migration history first. Keep intake offline for at least 24 hours after any prior traffic before initializing empty counters. Apply `20261217000001_inquiry_guards.sql` after the inquiry migration and before preview. Verify the legacy submit and claim grants are absent. Test two simultaneous submissions at the limit, denied claims, a failed provider and direct email in preview with synthetic data. For rollback disable the route, drain workers, back up guard state and run `20261217000001_inquiry_guards_rollback.sql` first. It preserves leads and leaves legacy access revoked. Reconcile unresolved attempts before any reactivation.

PostgreSQL limits new records to five per IP per rolling hour. The owner can lower `public.inquiry_guard.submission_limit` from 100 down to zero per rolling 24 hours. Only new records consume capacity. Up to 20 notification leases per rolling 24 hours are allowed globally, including retries. These bounded timestamp arrays discard expired entries on the next reservation.

A claim blocks all other sends until its matching success. A failure, lost completion or crash keeps the circuit open. Pause workers, inspect pending and uncertain records, reconcile with the provider and confirm billing safety. Only then may the database owner clear the observed lease with `update public.inquiry_guard set blocked_lease = null where blocked_lease = '<observed-uuid>'`. Never clear the attempt history to resume delivery.

### Staging, backup and rollback

Validate only on the hosted staging Supabase project running PostgreSQL 17, with the previous positioning migration gates satisfied. Back up the database before applying migrations. Apply the migration after the approved prior migrations, then preview the application with staging-only Supabase values. Test persistence with synthetic inquiry data and mock email; do not send from CI or use real contacts. Confirm RLS/grants and prove `anon`, `authenticated`, and `service_role` cannot read inquiry rows; verify the owner-only recovery function; test consent, same-origin enforcement, body limits, honeypot, trusted IP parsing, rate limiting, idempotency, concurrent notification claims, retained unknown outcomes, and owner recovery. Schedule the retention job, run it against an expired synthetic row, and verify only that row is removed. Test the accessible form states and no-JavaScript email fallback.

**Production release is blocked until all hosted PostgreSQL 17 staging checks pass, including no-public-read checks, concurrency/recovery checks, and a scheduled plus manually verified retention purge.** Record the staging database version, migration history, backup/snapshot, role/grant results, Cron job status and purge result, and preview URL/check results in the PR or release record. Local PostgreSQL 18.7 tests do not satisfy these gates. Do not apply to production until these items and explicit owner approval are recorded.

For rollback, run `20261214000001_secure_client_inquiries_rollback.sql` before repairing migration history. It refuses to drop the inquiry schema when any lead remains and removes the named retention job when `pg_cron` is enabled. Export and retain any submitted lead records before considering a separately owner-approved data deletion. If the safe rollback succeeds, repair only this migration with the installed Supabase CLI syntax:

```sh
supabase migration repair 20261214000001 --status reverted --remote=<staging-ref> --yes
```

The isolated `tests/run_secure_inquiry_staging.sh` harness requires a local database named `portfolio_secure_inquiry_test`, rejects remote hosts and non-empty public schemas, creates only synthetic rows/roles, and tests the migration chain, grants, write RPCs, idempotency, rate limiting, expiry, data-preserving rollback refusal and empty rollback. It does not submit through production or send email.

Do not apply either pending content/inquiry migrations to production or deploy as part of this increment. Production remains gated on explicit owner approval, verified backups/history, PostgreSQL 17 and hosted Supabase staging validation for both migrations, preview checks against migrated staging content, and the migration-before-build/prerender sequence.

### Local owner inquiry inbox (02.2)

The inbox is disabled unless all four `INQUIRY_ADMIN_*` settings in
`.env.local.example` are present, the Supabase endpoint and application origin
are loopback HTTP origins, and the application is outside Vercel. Use only a
local isolated project with synthetic records. Bind the app to localhost
(`pnpm dev --hostname localhost`). Hosted use requires separate release
approval and a reviewed deployment/auth configuration.

Apply the existing inquiry migrations first, then
`20261219000001_private_inquiry_inbox.sql` in the isolated project.
In local Supabase Auth, keep the email provider enabled
(`[auth.email] enabled = true`), block public signup
(`[auth] enable_signup = false`) and keep anonymous sign-in disabled
(`enable_anonymous_sign_ins = false`). Then manually create the owner with a
strong password and record the user's UUID. Do not disable the email provider:
owner password sign-in then fails with `email_provider_disabled` (HTTP 422).
`enable_signup` under `[auth]` only blocks new accounts; existing owners can
still sign in. As the database owner, provision the same UUID:

```sql
insert into inquiry_admin.owner(user_id) values ('<local owner UUID>');
```

Recent Supabase CLI versions name the local mail catcher section
`[local_smtp]`; the older `[inbucket]` section is not recognized. Run
`supabase config validate` after editing `supabase/config.toml`.

Set the four server-only environment values, restart the app and open
`http://localhost:3000/admin/inquiries`. Sign in with the local owner's
credentials. The access-only cookie expires at or before one hour. Each read
verifies the user against Auth and the SQL RPC checks the provisioned UUID and
live session; logout revokes the session. Filters are submitted in the request
body, and manual email replies use a mailto link. Never use real lead records
for these steps or log request bodies.

Rollback: disable the local environment settings and restart the app, then
apply `20261219000001_private_inquiry_inbox_rollback.sql` before any guard/base
rollback. The rollback removes only the two read functions, owner mapping
and private helper. It preserves inquiry records and existing controls.
The local PostgreSQL harness simulates the Auth SQL contract; hosted PostgreSQL
17 staging with actual signed sessions, signup settings, gateway roles,
logout and expiration remains a separate release gate.
