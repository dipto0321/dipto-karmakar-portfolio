# Engineering showcase release

Apply this procedure first to staging. The production database migration,
merge, and Vercel deployment each require approval. The homepage and
`/recruiter` are prerendered against the CMS selected at build time.

## Scope

`20261212000001_engineering_showcase.sql` is a transaction. It adds
`projects.status` and `projects.case_study`, refreshes the singleton hero and
about records, and upserts SkillVector, Spendrift, backendctl, nodeup, and the
portfolio. It updates contribution bullets for ten existing experience records.
Project and experience IDs remain stable for existing rows. The migration keeps
historical titles, periods, and engagement types, and leaves RLS and unrelated
tables in place. A second execution should reproduce the same rows.

## Before migration

1. Confirm the target Supabase project and Vercel environment independently.
   Confirm the current Vercel deployment ID for rollback. Pause editorial
   changes for the migration and validation window.
2. Review migration history and run `supabase db push --dry-run` against the
   intended project. Stop if the plan includes migrations outside the approved
   release. Confirm public reads are allowed and anonymous writes remain
   disallowed by the existing policies.
3. Export the affected rows from one consistent snapshot using an authorized
   database connection. Store the resulting JSON outside the repository and
   verify that it parses. Use actor-local database credentials and avoid
   printing the connection string. Run the following read-only query in the
   SQL editor or use `psql -XqAt -v ON_ERROR_STOP=1 -f snapshot.sql` with your
   configured connection.

   ```sql
   select jsonb_build_object(
     'hero_content', (select coalesce(jsonb_agg(to_jsonb(h)), '[]'::jsonb)
       from public.hero_content h where id = 1),
     'about_content', (select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb)
       from public.about_content a where id = 1),
     'projects', (select coalesce(jsonb_agg(to_jsonb(p) order by id), '[]'::jsonb)
       from public.projects p where title in (
         'SkillVector', 'Spendrift', 'backendctl', 'nodeup', 'diptokarmakar.me'
       ) or id in (
         '16f4b2b6-8c23-49a4-91eb-a3793b85973f',
         '787164c4-a82c-4f21-a614-20b7307bc743',
         'bafb75c2-57b5-4678-be84-7556b4fea5c4',
         '57576a2c-321c-48c8-a1da-75b2b3a02f66',
         '0a6e3cc2-cde5-43bf-a253-a49b050da213'
       )),
     'experiences', (select coalesce(jsonb_agg(to_jsonb(e) order by id), '[]'::jsonb)
       from public.experiences e where id in (
         'independent-software-engineer', 'myze-senior-frontend-engineer',
         'proptechcore-senior-frontend-engineer', 'kiwibot-senior-frontend-engineer',
         'youmewho-full-stack-developer', 'chosenmasters-full-stack-developer',
         'anansi-skills-back-end-developer', 'microverse-technical-support-engineer',
         'microverse-technical-support-engineer-pt', 'unipolar-software-developer'
       ))
   );
   ```

4. Review the snapshot for singleton rows, exactly ten experience IDs, duplicate
   project titles, and migration seed UUIDs assigned to unexpected project
   titles. The production baseline was four existing project titles and no
   SkillVector row. If that has changed, inspect the differences before applying.
   Record any rows that the migration is expected to insert. Secure a backup in
   the Supabase project as appropriate to its backup configuration.
5. Verify a production build and a Vercel preview using the staging CMS with
   migrated rows. Read the rendered content on both routes. A build can succeed
   with CMS fallback sections, so green build status alone is insufficient.

## Apply and verify

1. With approval, apply through the Supabase migration workflow so the migration
   is recorded. Export a second scoped snapshot using the same query before
   reopening editorial changes.
2. Compare both snapshots. Expect one singleton per content table, SkillVector
   followed by Spendrift, backendctl, nodeup, and the portfolio, and one
   featured project in that set. Verify case-study arrays and open each source
   or demo link. Compare experience IDs, companies, titles, dates, and
   engagement types. Only the contribution arrays should differ.
3. Check anonymous reads using the app's publishable key. Verify that
   `/api/keep-alive` responds successfully. Build and promote the approved
   Vercel revision against the migrated production CMS after merge approval.
4. Inspect the deployed homepage and Recruiter View for CMS errors and correct
   identity, projects, availability, and canonical URLs. Verify robots,
   sitemap, and social previews. Download `/Dipto_Karmakar_software.pdf` from
   each résumé action, check its SHA-256 against the approved repository asset,
   and check the old URL returns a 308 to it. The new URL avoids reusing a
   previously cached PDF. External social caches may need a refresh.

## Recovery and rollback

If the CMS migration fails within its transaction, inspect the migration
history and compare the scoped snapshot before retrying. If the migration
succeeds and the Vercel build fails, keep the current healthy production
deployment serving traffic. Correct the build or CMS read issue and rebuild
the same approved revision only after validating it on staging. A successful
build that renders CMS fallbacks should be treated as a failed release.

If a bad revision is already serving, restore the last healthy Vercel
deployment first. If postponing the release requires reverting the CMS,
review and apply a compensating transaction with these safeguards:

- Lock the affected tables for the brief comparison and restore. Compare the
  current affected rows with the post-migration snapshot from step 2. Abort
  on differences so an intervening CMS edit is preserved for review.
- Restore the hero and about singleton fields and each changed project field
  from the pre-migration snapshot by ID. Restore only `impact` for the
  experience rows. Restore prior project status and case studies when those
  columns already existed. Otherwise use the new columns' default values.
- Remove only rows identified in both snapshots as migration-created that
  still match the post-migration copy. Keep the additive columns because the
  application can read either shape. Record the compensating migration and
  keep the original application record in migration history.
- Compare the restored values to the backup before committing. Verify anonymous
  reads and both the rendered deployment and PDF redirect after recovery.
  A restored deployment already contains its build-time content. Rebuild only
  when needed to publish the restored CMS state. If a compensating migration
  was applied, release again using a new reviewed forward migration.

Rehearse both forward and compensating changes on staging before production.
