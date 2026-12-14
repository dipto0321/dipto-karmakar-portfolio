-- Synthetic schema and rows for isolated migration validation only.
create table public.hero_content (
  id integer primary key,
  title text not null,
  headline text not null,
  tagline text not null,
  availability text not null
);

create table public.about_content (
  id integer primary key,
  heading text not null,
  body text not null,
  capabilities jsonb not null default '[]'
);

create table public.experiences (
  id text primary key,
  role text not null,
  company text not null,
  period text not null,
  location text,
  is_current boolean not null default false,
  impact text[] not null default '{}',
  technologies text[] not null default '{}',
  sort_order integer not null default 0
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  tech_stack text[] not null default '{}',
  architecture_highlights text[] not null default '{}',
  links json not null default '[]',
  featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.experiences (id, role, company, period, impact) values
  ('independent-software-engineer', 'Independent Software Engineer', 'Self-Employed', 'May 2025 - Present', array['Synthetic test fixture']),
  ('myze-senior-frontend-engineer', 'Senior Frontend Engineer', 'Myze', 'Mar 2025 - Apr 2025', array['Synthetic test fixture']),
  ('proptechcore-senior-frontend-engineer', 'Senior Frontend Engineer', 'ProptechCore', 'Oct 2022 - Feb 2025', array['Synthetic test fixture']),
  ('kiwibot-senior-frontend-engineer', 'Full-Stack Developer', 'Kiwibot', 'Aug 2021 - May 2022', array['Synthetic test fixture']),
  ('youmewho-full-stack-developer', 'Full Stack Developer', 'YouMeWho', 'Feb 2021 - May 2021', array['Synthetic test fixture']),
  ('chosenmasters-full-stack-developer', 'Full Stack Developer', 'Chosenmasters', 'Jun 2020 - Jan 2021', array['Synthetic test fixture']),
  ('anansi-skills-back-end-developer', 'Back End Developer', 'Anansi Skills', 'Sep 2019 - Dec 2019', array['Synthetic test fixture']),
  ('microverse-technical-support-engineer', 'Technical Support Engineer', 'Microverse', 'Jun 2019 - Aug 2019', array['Synthetic test fixture']),
  ('microverse-technical-support-engineer-pt', 'Technical Support Engineer (Part-time)', 'Microverse', 'Jan 2019 - May 2019', array['Synthetic test fixture']),
  ('unipolar-software-developer', 'Software Developer', 'Unipolar Automation Technologies', 'Apr 2014 - Jun 2016', array['Synthetic test fixture']);

insert into public.hero_content (id, title, headline, tagline, availability)
values (1, 'Senior Software Engineer', 'Synthetic headline', 'Synthetic tagline', 'Open to engineering roles');

insert into public.about_content (id, heading, body)
values (1, 'Synthetic about', 'Synthetic about body');
