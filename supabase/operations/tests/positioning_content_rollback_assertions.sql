do $$
begin
  if (select count(*) from positioning_backup_20261213000001.hero_content)
    <> (select count(*) from positioning_backup_20261213000001.hero_content b join public.hero_content t using (id))
    or (select count(*) from positioning_backup_20261213000001.about_content)
    <> (select count(*) from positioning_backup_20261213000001.about_content b join public.about_content t using (id))
    or (select count(*) from positioning_backup_20261213000001.experiences)
    <> (select count(*) from positioning_backup_20261213000001.experiences b join public.experiences t using (id))
    or (select count(*) from positioning_backup_20261213000001.projects)
    <> (select count(*) from positioning_backup_20261213000001.projects b join public.projects t using (id)) then
    raise exception 'Rollback did not restore every snapshotted row';
  end if;
  if exists (
    select 1
    from positioning_backup_20261213000001.hero_content as backup
    join public.hero_content as target using (id)
    where target.title is distinct from backup.title
      or target.headline is distinct from backup.headline
      or target.tagline is distinct from backup.tagline
      or target.availability is distinct from backup.availability
  ) then
    raise exception 'Hero content was not restored from the snapshot';
  end if;
  if exists (
    select 1
    from positioning_backup_20261213000001.experiences as backup
    join public.experiences as target using (id)
    where target.role is distinct from backup.role
      or target.impact is distinct from backup.impact
  ) then
    raise exception 'Experience content was not restored from the snapshot';
  end if;
  if exists (
    select 1
    from positioning_backup_20261213000001.about_content as backup
    join public.about_content as target using (id)
    where target.heading is distinct from backup.heading
      or target.body is distinct from backup.body
  ) then
    raise exception 'About content was not restored from the snapshot';
  end if;
  if exists (
    select 1
    from positioning_backup_20261213000001.projects as backup
    join public.projects as target using (id)
    where target.featured is distinct from backup.featured
      or target.sort_order is distinct from backup.sort_order
  ) then
    raise exception 'Project ordering was not restored from the snapshot';
  end if;
end;
$$;
