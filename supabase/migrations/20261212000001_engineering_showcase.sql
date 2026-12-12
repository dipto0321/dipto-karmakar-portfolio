-- Review and apply through the Supabase migration workflow after approval.
-- Update the known portfolio content without deleting rows or changing access policies.
begin;

alter table public.projects
  add column if not exists status text,
  add column if not exists case_study jsonb not null default '[]'::jsonb;

insert into public.hero_content (id, title, headline, tagline, availability)
values (
  1,
  'Senior Software Engineer',
  'Beyond frameworks. Focused on solving problems.',
  'I build software across the stack, modernize existing systems, and turn complex problems into practical solutions. I’m curious about how systems work and keep learning by building with tools new to me.',
  'Open to engineering roles'
)
on conflict (id) do update set
  title = excluded.title,
  headline = excluded.headline,
  tagline = excluded.tagline,
  availability = excluded.availability;

insert into public.about_content (id, heading, body, capabilities)
values (
  1,
  'About me',
  'Over more than a decade in software, I’ve built industrial desktop tools, real-time interfaces, and backend APIs. My deepest commercial experience is in frontend architecture with React and TypeScript. At Kiwibot, Chosenmasters, and Anansi Skills I also built or integrated backend services. I use independent projects to explore Rust, Go, and how to put language models to work inside predictable software.',
  $$[
    {"label": "Architecture and modernization", "items": ["Commercial · Nx micro-frontends at Kiwibot and a shared React component library at ProptechCore."]},
    {"label": "Backend and API design", "items": ["Commercial · FastAPI and PostgreSQL at Kiwibot, Node.js authentication at Chosenmasters, and Django REST APIs at Anansi Skills.", "Independent · Expense APIs and data modeling for Spendrift."]},
    {"label": "Product and full-stack engineering", "items": ["Commercial · B2B dashboards, checkout, onboarding, and design systems with React and TypeScript."]},
    {"label": "Real-time systems and integrations", "items": ["Commercial · WebSocket checkout and order events, SumUp payments, and an MQTT dashboard prototype."]},
    {"label": "Developer tooling and automation", "items": ["Independent · Python project generation with backendctl and Node.js version upgrades with nodeup."]},
    {"label": "Applied AI and agentic engineering", "items": ["Independent · Advisory coaching in SkillVector and reviewable expense parsing in Spendrift.", "Ongoing learning · LLM evaluation and agentic workflows."]},
    {"label": "Testing and engineering quality", "items": ["Commercial · Code review and mentoring at Microverse.", "Independent · Playwright browser checks and CI for this site."]}
  ]$$::jsonb
)
on conflict (id) do update set
  heading = excluded.heading,
  body = excluded.body,
  capabilities = excluded.capabilities;

-- Match only the five named showcase projects. Existing UUIDs can differ between environments.
with showcase (seed_id, title, status, description, tech_stack, architecture_highlights, links, case_study, featured, sort_order) as (
  values
    (
      '16f4b2b6-8c23-49a4-91eb-a3793b85973f'::uuid, 'SkillVector', 'Rust hackathon demo',
      'A local-first learner workspace built for a Rust hackathon challenge. It compares current and target skills, plans study milestones around prerequisites, and offers optional LLM-assisted coaching.',
      array['Rust', 'Axum', 'Askama', 'HTMX', 'SQLite', 'SQLx'],
      array['Deterministic skill-gap analysis and prerequisite-aware replanning.', 'Persistent learner workspaces with separate study progress and proficiency records.'],
      '[{"label": "Source code", "url": "https://github.com/dipto0321/skillvector"}, {"label": "Watch demo", "url": "https://www.loom.com/share/9287a6f0291349738eb1106936ccfea9"}]'::json,
      $$[
        {"heading": "Problem and constraints", "body": "The challenge called for a skill profile, gap analysis, a learning path, progress checks, and an agent feature. The demo had to work as a single local process."},
        {"heading": "Architecture", "body": "Axum handlers render Askama templates. Rust domain logic computes gaps and orders milestones. SQLx and embedded migrations persist profiles, target skills, and study credit in SQLite."},
        {"heading": "Planning and progress", "body": "The planner distinguishes taxonomy relationships from authored prerequisites. Completing a study milestone can unlock later work while proficiency changes require a separate assessment."},
        {"heading": "Coaching and trade-offs", "body": "A Groq-backed coach receives limited context. The app validates advice, rejects stale results, and falls back to local guidance when the provider fails. The single-process setup makes the demo easy to run and limits it to local use."},
        {"heading": "Testing and takeaway", "body": "The repository includes Rust tests for planning, persistence, and HTTP behavior, plus JavaScript tests for browser helpers. Keeping the planner independent of the coach makes core behavior reproducible with or without a model."}
      ]$$::jsonb,
      true, 1
    ),
    (
      '787164c4-a82c-4f21-a614-20b7307bc743'::uuid, 'Spendrift', 'Independent product · Hosted app',
      'A personal finance tracker with currency-specific workspaces for expenses, categories, budgets, and reports.',
      array['TanStack Start', 'React', 'TypeScript', 'FastAPI', 'PostgreSQL', 'SQLModel'],
      array['Bulk expense entry supports per-row retry. AI-assisted parsing fills the same review form used for manual entry.'],
      '[{"label": "Open app", "url": "https://myspendrift.vercel.app/"}, {"label": "Frontend source", "url": "https://github.com/dipto0321/spendrift-fe"}, {"label": "Backend source", "url": "https://github.com/dipto0321/spendrift-be"}]'::json,
      $$[
        {"heading": "Problem and architecture", "body": "Tracking expenses across currencies called for separate workspaces. A TanStack Start frontend uses a FastAPI service backed by PostgreSQL, with SQLModel for data access and Alembic for migrations."},
        {"heading": "Engineering decision", "body": "Pasted text becomes candidate expense rows. A user reviews them before saving. Bulk entry keeps failed rows available for retry when a batch succeeds only in part."},
        {"heading": "Validation", "body": "The repositories document frontend checks with Vitest and backend tests with pytest. Using one review flow for both entry modes keeps the approval step consistent."}
      ]$$::jsonb,
      false, 2
    ),
    (
      'bafb75c2-57b5-4678-be84-7556b4fea5c4'::uuid, 'backendctl', 'Open source · Published on PyPI',
      'A Python CLI that scaffolds FastAPI, Flask, or Django REST Framework backends with configurable database, authentication, and tooling.',
      array['Python', 'Typer', 'Rich', 'pytest'],
      array['Interactive and flag-driven setup with framework-specific migrations and test scaffolding.'],
      '[{"label": "Source code", "url": "https://github.com/dipto0321/backendctl"}, {"label": "PyPI", "url": "https://pypi.org/project/backendctl/"}]'::json,
      $$[
        {"heading": "Problem and design", "body": "Repeated backend setup meant revisiting similar choices about auth, storage, migrations, and testing. The generator captures those choices and renders a framework-specific starter."},
        {"heading": "Trade-off and validation", "body": "Supporting several frameworks increases the number of template combinations to maintain. The repository documents automated tests, and generated projects include pytest scaffolding for further verification."}
      ]$$::jsonb,
      false, 3
    ),
    (
      '57576a2c-321c-48c8-a1da-75b2b3a02f66'::uuid, 'nodeup', 'Open source · Released CLI',
      'A Go CLI that upgrades Node.js through the installed version manager and can migrate global npm packages.',
      array['Go', 'Node.js', 'GoReleaser', 'GitHub Actions'],
      array['Uses version-manager adapters and snapshots global packages before migration.'],
      '[{"label": "Source code", "url": "https://github.com/dipto0321/nodeup"}, {"label": "Releases", "url": "https://github.com/dipto0321/nodeup/releases"}]'::json,
      $$[
        {"heading": "Problem and trade-off", "body": "Upgrading Node.js and restoring global packages takes several commands and varies by version manager. A Go binary can run independently of the Node.js installation it is updating."},
        {"heading": "Testing and status", "body": "The project documents CI across Linux, macOS, and Windows. The fnm and Homebrew workflow has the most hands-on use, and behavior can vary across version managers."}
      ]$$::jsonb,
      false, 4
    ),
    (
      '0a6e3cc2-cde5-43bf-a253-a49b050da213'::uuid, 'diptokarmakar.me', 'Independent project · Live site',
      'This portfolio uses Next.js Server Components and Supabase to publish projects and career history.',
      array['Next.js', 'TypeScript', 'Tailwind CSS', 'Supabase', 'Playwright'],
      array['Read-only CMS queries use public select policies. Suspense boundaries let sections load independently.'],
      '[{"label": "Source code", "url": "https://github.com/dipto0321/dipto-karmakar-portfolio"}]'::json,
      $$[
        {"heading": "Architecture and trade-off", "body": "Supabase stores editable portfolio copy while Next.js handles rendering and metadata. The CMS allows content edits without a code change. The site keeps contact and résumé links available if a CMS query fails."},
        {"heading": "Validation", "body": "Playwright covers navigation, keyboard access, CMS rendering, and résumé download. CI checks types and lint, builds the app, and runs Lighthouse on pull requests."}
      ]$$::jsonb,
      false, 5
    )
)
insert into public.projects (
  id, title, status, description, tech_stack, architecture_highlights, links, case_study, featured, sort_order
)
select
  coalesce(existing.id, showcase.seed_id), showcase.title, showcase.status, showcase.description,
  showcase.tech_stack, showcase.architecture_highlights, showcase.links, showcase.case_study,
  showcase.featured, showcase.sort_order
from showcase
left join lateral (
  select id from public.projects where title = showcase.title order by created_at, id limit 1
) existing on true
on conflict (id) do update set
  status = excluded.status,
  description = excluded.description,
  tech_stack = excluded.tech_stack,
  architecture_highlights = excluded.architecture_highlights,
  links = excluded.links,
  case_study = excluded.case_study,
  featured = excluded.featured,
  sort_order = excluded.sort_order;

-- Keep historical titles, dates, and engagement types. Rewrite only contribution text.
update public.experiences as experience
set impact = revised.impact
from (values
  ('independent-software-engineer', array[
    'Built SkillVector for a Rust hackathon, including SQLite persistence, deterministic skill-gap analysis, and an advisory LLM coach.',
    'Built Spendrift from interface to database and published backendctl and nodeup as open-source tools.'
  ]),
  ('myze-senior-frontend-engineer', array[
    'Built a multilingual tablet checkout in React and TypeScript with SumUp payments.',
    'Implemented client-side WebSocket device pairing and payment tracking. Collaborated with backend engineers on the API contracts for shared checkout state.',
    'Built reusable product views and GraphQL data tables for store workflows.'
  ]),
  ('proptechcore-senior-frontend-engineer', array[
    'Translated Figma designs into a shared React component library documented in Storybook.',
    'Owned frontend architecture and estimates, and delivered onboarding and property-manager invitation flows.',
    'Built office energy dashboards using live WebSocket data and implemented the dashboard for an MQTT-based IoT prototype.'
  ]),
  ('kiwibot-senior-frontend-engineer', array[
    'Built a FastAPI service over PostgreSQL with filters that let data engineers query operational records directly.',
    'Led the refactor of the robot operations console into Nx micro-frontends and added live WebSocket order notifications for supervisors.',
    'Evaluated Amazon Kinesis for robot video streaming and documented why the processing delay made it unsuitable.'
  ]),
  ('youmewho-full-stack-developer', array[
    'Built a Chrome extension to collect and import merchandise data into inventory workflows.',
    'Researched Facebook API integrations for social marketing features.'
  ]),
  ('chosenmasters-full-stack-developer', array[
    'Implemented social and email authentication across the React client and Node.js backend.',
    'Integrated payments and a print-on-demand API for artist merchandise.',
    'Worked with the CTO and founder on track uploads, streaming, and subscriptions.'
  ]),
  ('anansi-skills-back-end-developer', array[
    'Designed and documented a Django REST Framework API with social authentication and role-based access.',
    'Integrated and deployed a Keras model on Google Cloud for educational analytics.'
  ]),
  ('microverse-technical-support-engineer', array[
    'Reviewed Ruby, Rails, JavaScript, and React submissions and provided one-to-one guidance.',
    'Mentored learners and coordinated part-time code reviewers.'
  ]),
  ('microverse-technical-support-engineer-pt', array[
    'Reviewed student submissions covering HTML, CSS, Ruby, Rails, and database fundamentals.'
  ]),
  ('unipolar-software-developer', array[
    'Built C#/WPF desktop tools for live packaging-machine and gas turbine monitoring.',
    'Integrated a shipment slip tool with conveyor equipment for automated counting during loading.'
  ])
) as revised (id, impact)
where experience.id = revised.id;

commit;
