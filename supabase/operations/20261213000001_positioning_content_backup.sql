-- Run against the target staging database after the showcase migration and
-- immediately before 20261213000001_positioning_content.sql.
-- The backup schema is not exposed through Supabase's public API.
begin;

create schema positioning_backup_20261213000001;

create table positioning_backup_20261213000001.hero_content as
select id, title, headline, tagline, availability
from public.hero_content
where id = 1;

create table positioning_backup_20261213000001.about_content as
select id, heading, body
from public.about_content
where id = 1;

create table positioning_backup_20261213000001.experiences as
select id, role, impact
from public.experiences
where id = any(array[
  'myze-senior-frontend-engineer',
  'proptechcore-senior-frontend-engineer',
  'kiwibot-senior-frontend-engineer',
  'youmewho-full-stack-developer',
  'chosenmasters-full-stack-developer',
  'anansi-skills-back-end-developer',
  'microverse-technical-support-engineer',
  'microverse-technical-support-engineer-pt',
  'unipolar-software-developer'
]);

create table positioning_backup_20261213000001.projects as
select id, featured, sort_order
from public.projects
where title = 'diptokarmakar.me';

do $$
begin
  if (select count(*) from positioning_backup_20261213000001.hero_content) <> 1 then
    raise exception 'Expected one hero row in positioning backup';
  end if;
  if (select count(*) from positioning_backup_20261213000001.about_content) <> 1 then
    raise exception 'Expected one about row in positioning backup';
  end if;
  if (select count(*) from positioning_backup_20261213000001.experiences) <> 9 then
    raise exception 'Expected nine experience rows in positioning backup';
  end if;
  if (select count(*) from positioning_backup_20261213000001.projects) < 1 then
    raise exception 'Expected portfolio project row in positioning backup';
  end if;
end;
$$;

commit;
