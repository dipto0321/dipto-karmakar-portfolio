-- Increment 01.1: portfolio positioning and evidence cleanup.
-- Review and apply through the Supabase migration workflow after approval.
-- This migration updates CMS copy only; it does not alter access policies.
-- Prerequisite: 20261212000001_engineering_showcase.sql must be applied first.
begin;

do $$
begin
  if not exists (select 1 from public.hero_content where id = 1) then
    raise exception 'Missing hero_content row 1';
  end if;
  if not exists (select 1 from public.about_content where id = 1) then
    raise exception 'Missing about_content row 1';
  end if;
  if (
    select count(*)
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
    ])
  ) <> 9 then
    raise exception 'Expected all nine experience rows from the approved CMS history';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'projects'
      and column_name = 'case_study'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'projects'
      and column_name = 'status'
  ) then
    raise exception 'Apply 20261212000001_engineering_showcase.sql before this migration';
  end if;
  if not exists (select 1 from public.projects where title = 'diptokarmakar.me') then
    raise exception 'Expected portfolio project from 20261212000001_engineering_showcase.sql';
  end if;
end;
$$;

update public.hero_content
set
  title = 'Senior Software Engineer',
  headline = 'I build products and the systems behind them.',
  tagline = 'I design and deliver software across product interfaces, backend services, data, and real-time integrations. My commercial work spans frontend architecture and API delivery, alongside independent products and developer tools.',
  availability = 'Open to engineering roles'
where id = 1;

update public.about_content
set
  heading = 'Software engineering across the stack',
  body = 'I have built industrial desktop tools, commercial product interfaces, backend APIs, and real-time integrations. My commercial experience includes React and TypeScript architecture, a FastAPI service over PostgreSQL, Django REST APIs, and Node.js authentication and integrations. I have also built independent products and developer tools, including Spendrift, backendctl, and nodeup. I focus on clear system boundaries, dependable workflows, and practical delivery from interface to data layer.'
where id = 1;

-- Use concise, readable titles while preserving the historical roles and dates.
update public.experiences
set role = 'Senior Frontend Engineer'
where id in (
  'myze-senior-frontend-engineer',
  'proptechcore-senior-frontend-engineer'
);

update public.experiences
set role = 'Full-Stack Developer'
where id = 'kiwibot-senior-frontend-engineer';

-- Keep all career entries while condensing older roles. The existing 100-machine
-- scope is retained; disputed percentage and multiplier claims are omitted.
update public.experiences as experience
set impact = revised.impact
from (values
  ('youmewho-full-stack-developer', array[
    'Built a Chrome extension to collect merchandise data for inventory workflows and researched social-media API integrations.'
  ]),
  ('chosenmasters-full-stack-developer', array[
    'Implemented social and email authentication across React and Node.js, plus payment and print-on-demand integrations.',
    'Worked with the CTO and founder on track uploads, streaming, and subscriptions.'
  ]),
  ('anansi-skills-back-end-developer', array[
    'Designed and documented a role-based Django REST API with social authentication.',
    'Integrated and deployed a Keras model on Google Cloud for educational analytics.'
  ]),
  ('microverse-technical-support-engineer', array[
    'Reviewed Ruby, Rails, JavaScript, and React submissions and provided one-to-one learner guidance.'
  ]),
  ('microverse-technical-support-engineer-pt', array[
    'Reviewed submissions covering HTML, CSS, Ruby, Rails, and database fundamentals.'
  ]),
  ('unipolar-software-developer', array[
    'Built C#/WPF tools for live monitoring of 100 packaging machines and gas-turbine data, plus a shipment-slip tool integrated with conveyor equipment.'
  ])
) as revised (id, impact)
where experience.id = revised.id;

-- Leave the portfolio available as evidence, after the engineering projects.
update public.projects
set featured = false, sort_order = 99
where title = 'diptokarmakar.me';

commit;
