-- Run immediately after the positioning migration while CMS writes are paused.
-- Rollback compares live rows to these post-migration values before restoring.
begin;

create table positioning_backup_20261213000001.hero_content_after as
select id, title, headline, tagline, availability
from public.hero_content
where id = 1;

create table positioning_backup_20261213000001.about_content_after as
select id, heading, body
from public.about_content
where id = 1;

create table positioning_backup_20261213000001.experiences_after as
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

create table positioning_backup_20261213000001.projects_after as
select id, featured, sort_order
from public.projects
where title = 'diptokarmakar.me';

do $$
begin
  if (select count(*) from positioning_backup_20261213000001.hero_content_after) <> 1
    or (select count(*) from positioning_backup_20261213000001.about_content_after) <> 1
    or (select count(*) from positioning_backup_20261213000001.experiences_after) <> 9
    or (select count(*) from positioning_backup_20261213000001.projects_after) < 1 then
    raise exception 'Post-migration snapshot is incomplete';
  end if;
end;
$$;

commit;
