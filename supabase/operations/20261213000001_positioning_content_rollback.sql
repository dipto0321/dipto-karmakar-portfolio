-- Restore the pre-migration snapshot only if CMS rows still match the
-- post-migration snapshot. Locks and all checks run in the restore transaction.
begin;

do $$
begin
  if to_regclass('positioning_backup_20261213000001.hero_content') is null
    or to_regclass('positioning_backup_20261213000001.about_content') is null
    or to_regclass('positioning_backup_20261213000001.experiences') is null
    or to_regclass('positioning_backup_20261213000001.projects') is null
    or to_regclass('positioning_backup_20261213000001.hero_content_after') is null
    or to_regclass('positioning_backup_20261213000001.about_content_after') is null
    or to_regclass('positioning_backup_20261213000001.experiences_after') is null
    or to_regclass('positioning_backup_20261213000001.projects_after') is null then
    raise exception 'Positioning pre/post snapshots are incomplete; refusing rollback';
  end if;

  perform target.id
  from public.hero_content as target
  join positioning_backup_20261213000001.hero_content_after as snapshot using (id)
  for update of target;
  perform target.id
  from public.about_content as target
  join positioning_backup_20261213000001.about_content_after as snapshot using (id)
  for update of target;
  perform target.id
  from public.experiences as target
  join positioning_backup_20261213000001.experiences_after as snapshot using (id)
  for update of target;
  perform target.id
  from public.projects as target
  join positioning_backup_20261213000001.projects_after as snapshot using (id)
  for update of target;

  if (select count(*) from public.hero_content as target join positioning_backup_20261213000001.hero_content_after as snapshot using (id)) <> 1
    or (select count(*) from public.about_content as target join positioning_backup_20261213000001.about_content_after as snapshot using (id)) <> 1
    or (select count(*) from public.experiences as target join positioning_backup_20261213000001.experiences_after as snapshot using (id)) <> 9
    or (select count(*) from public.projects as target join positioning_backup_20261213000001.projects_after as snapshot using (id)) <> (select count(*) from positioning_backup_20261213000001.projects_after) then
    raise exception 'Positioning CMS rows are missing; refusing rollback';
  end if;

  if exists (
    select 1
    from public.hero_content as target
    join positioning_backup_20261213000001.hero_content_after as snapshot using (id)
    where row(target.title, target.headline, target.tagline, target.availability)
      is distinct from row(snapshot.title, snapshot.headline, snapshot.tagline, snapshot.availability)
  ) or exists (
    select 1
    from public.about_content as target
    join positioning_backup_20261213000001.about_content_after as snapshot using (id)
    where row(target.heading, target.body)
      is distinct from row(snapshot.heading, snapshot.body)
  ) or exists (
    select 1
    from public.experiences as target
    join positioning_backup_20261213000001.experiences_after as snapshot using (id)
    where row(target.role, target.impact)
      is distinct from row(snapshot.role, snapshot.impact)
  ) or exists (
    select 1
    from public.projects as target
    join positioning_backup_20261213000001.projects_after as snapshot using (id)
    where row(target.featured, target.sort_order)
      is distinct from row(snapshot.featured, snapshot.sort_order)
  ) then
    raise exception 'CMS rows changed since post-migration snapshot; refusing rollback';
  end if;
end;
$$;

update public.hero_content as target
set title = backup.title,
    headline = backup.headline,
    tagline = backup.tagline,
    availability = backup.availability
from positioning_backup_20261213000001.hero_content as backup
where target.id = backup.id;

update public.about_content as target
set heading = backup.heading,
    body = backup.body
from positioning_backup_20261213000001.about_content as backup
where target.id = backup.id;

update public.experiences as target
set role = backup.role,
    impact = backup.impact
from positioning_backup_20261213000001.experiences as backup
where target.id = backup.id;

update public.projects as target
set featured = backup.featured,
    sort_order = backup.sort_order
from positioning_backup_20261213000001.projects as backup
where target.id = backup.id;

commit;
