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
