-- Increment 02: private client inquiry storage.
-- The server route uses narrowly scoped RPC functions; tables have no API grants.
begin;

create table public.client_inquiries (
  id uuid primary key default gen_random_uuid(),
  idempotency_key uuid not null unique,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  email text not null check (
    char_length(email) between 3 and 254
    and position('@' in email) between 2 and char_length(email) - 2
  ),
  service text not null check (service in (
    'modernization', 'product_mvp', 'backend_api_integrations', 'b2b_partnership', 'other'
  )),
  description text not null check (char_length(btrim(description)) between 10 and 4000),
  company text check (company is null or char_length(company) between 1 and 120),
  timeline text check (timeline is null or char_length(timeline) between 1 and 120),
  budget text check (budget is null or char_length(budget) between 1 and 120),
  consent_version text not null check (consent_version = 'inquiry-privacy-v1'),
  consented_at timestamptz not null default now(),
  delivery_status text not null default 'pending' check (
    delivery_status in ('pending', 'sent', 'failed', 'not_configured')
  ),
  delivery_attempts integer not null default 0 check (delivery_attempts >= 0),
  delivery_failure_code text check (
    delivery_failure_code is null or delivery_failure_code in (
      'provider_unavailable', 'provider_rejected', 'provider_rate_limited', 'provider_timeout'
    )
  ),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '180 days'),
  check (
    (delivery_status = 'failed' and delivery_failure_code is not null)
    or (delivery_status <> 'failed' and delivery_failure_code is null)
  )
);

create index client_inquiries_expires_at_idx on public.client_inquiries (expires_at);

create table public.client_inquiry_rate_limits (
  ip_hash text primary key check (ip_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0),
  expires_at timestamptz not null default (now() + interval '2 days')
);

create index client_inquiry_rate_limits_expires_at_idx
  on public.client_inquiry_rate_limits (expires_at);

alter table public.client_inquiries enable row level security;
alter table public.client_inquiry_rate_limits enable row level security;
revoke all on table public.client_inquiries from public, anon, authenticated, service_role;
revoke all on table public.client_inquiry_rate_limits from public, anon, authenticated, service_role;

create function public.submit_client_inquiry(
  p_idempotency_key uuid,
  p_name text,
  p_email text,
  p_service text,
  p_description text,
  p_company text,
  p_timeline text,
  p_budget text,
  p_consent boolean,
  p_rate_limit_hash text
)
returns table (
  inquiry_id uuid,
  was_created boolean,
  delivery_status text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing public.client_inquiries%rowtype;
  requests_in_window integer;
  inquiry_created_at timestamptz;
begin
  if p_idempotency_key is null or p_name is null or p_email is null
    or p_service is null or p_description is null
    or p_consent is distinct from true
    or p_rate_limit_hash is null or p_rate_limit_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'INQUIRY_INVALID' using errcode = '22023';
  end if;

  select inquiry.* into existing
  from public.client_inquiries as inquiry
  where inquiry.idempotency_key = p_idempotency_key
  for update;

  if found then
    if row(existing.name, existing.email, existing.service, existing.description,
           existing.company, existing.timeline, existing.budget)
      is distinct from row(
        btrim(p_name), lower(btrim(p_email)), p_service, btrim(p_description),
        nullif(btrim(p_company), ''), nullif(btrim(p_timeline), ''), nullif(btrim(p_budget), '')
      ) then
      raise exception 'INQUIRY_IDEMPOTENCY_CONFLICT' using errcode = '22023';
    end if;
    return query select existing.id, false, existing.delivery_status, existing.created_at;
    return;
  end if;

  insert into public.client_inquiry_rate_limits as limits (
    ip_hash, window_started_at, request_count, expires_at
  ) values (p_rate_limit_hash, now(), 1, now() + interval '2 days')
  on conflict (ip_hash) do update
  set window_started_at = case
        when limits.window_started_at <= now() - interval '1 hour' then now()
        else limits.window_started_at
      end,
      request_count = case
        when limits.window_started_at <= now() - interval '1 hour' then 1
        else limits.request_count + 1
      end,
      expires_at = now() + interval '2 days'
  returning request_count into requests_in_window;

  if requests_in_window > 5 then
    raise exception 'INQUIRY_RATE_LIMITED' using errcode = 'P0001';
  end if;

  insert into public.client_inquiries as inquiry (
    idempotency_key, name, email, service, description, company, timeline, budget,
    consent_version
  ) values (
    p_idempotency_key, btrim(p_name), lower(btrim(p_email)), p_service,
    btrim(p_description), nullif(btrim(p_company), ''),
    nullif(btrim(p_timeline), ''), nullif(btrim(p_budget), ''), 'inquiry-privacy-v1'
  )
  returning inquiry.id, inquiry.created_at
  into inquiry_id, inquiry_created_at;

  was_created := true;
  delivery_status := 'pending';
  created_at := inquiry_created_at;
  return next;
end;
$$;

create function public.set_client_inquiry_delivery(
  p_inquiry_id uuid,
  p_delivery_status text,
  p_failure_code text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_delivery_status not in ('sent', 'failed', 'not_configured')
    or (p_delivery_status = 'failed' and p_failure_code not in (
      'provider_unavailable', 'provider_rejected', 'provider_rate_limited', 'provider_timeout'
    ))
    or (p_delivery_status <> 'failed' and p_failure_code is not null) then
    raise exception 'INQUIRY_DELIVERY_STATUS_INVALID' using errcode = '22023';
  end if;

  update public.client_inquiries as inquiry
  set delivery_status = p_delivery_status,
      delivery_attempts = inquiry.delivery_attempts + case
        when p_delivery_status in ('sent', 'failed') then 1 else 0
      end,
      delivery_failure_code = p_failure_code
  where inquiry.id = p_inquiry_id;

  if not found then
    raise exception 'INQUIRY_NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$$;

create function public.purge_expired_client_inquiries()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted_inquiries integer;
begin
  delete from public.client_inquiries where expires_at <= now();
  get diagnostics deleted_inquiries = row_count;
  delete from public.client_inquiry_rate_limits where expires_at <= now();
  return deleted_inquiries;
end;
$$;

revoke all on function public.submit_client_inquiry(uuid, text, text, text, text, text, text, text, boolean, text)
  from public, anon, authenticated, service_role;
revoke all on function public.set_client_inquiry_delivery(uuid, text, text)
  from public, anon, authenticated, service_role;
revoke all on function public.purge_expired_client_inquiries()
  from public, anon, authenticated, service_role;

grant execute on function public.submit_client_inquiry(uuid, text, text, text, text, text, text, text, boolean, text)
  to service_role;
grant execute on function public.set_client_inquiry_delivery(uuid, text, text)
  to service_role;

commit;
