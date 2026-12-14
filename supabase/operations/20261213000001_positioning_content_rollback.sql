-- Restore the exact row values captured by 20261213000001_positioning_content_backup.sql.
-- Run only against the same database and snapshot created before the migration.
begin;

do $$
begin
  if to_regclass('positioning_backup_20261213000001.hero_content') is null
    or to_regclass('positioning_backup_20261213000001.about_content') is null
    or to_regclass('positioning_backup_20261213000001.experiences') is null
    or to_regclass('positioning_backup_20261213000001.projects') is null then
    raise exception 'Positioning backup is incomplete; refusing rollback';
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
