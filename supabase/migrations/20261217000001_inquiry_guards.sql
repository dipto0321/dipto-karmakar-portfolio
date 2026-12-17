begin;

-- Keep legacy implementations private. Old deployments cannot bypass reservations.
revoke execute on function public.submit_client_inquiry(uuid,text,text,text,text,text,text,text,boolean,text) from service_role;
revoke execute on function public.claim_client_inquiry_delivery(uuid,uuid) from service_role;

alter table public.client_inquiry_rate_limits
  add column accepted_at timestamptz[] not null default '{}';

create table public.inquiry_guard (
  singleton boolean primary key default true check (singleton),
  submission_limit integer not null default 100 check (submission_limit between 0 and 100),
  submissions timestamptz[] not null default '{}',
  attempts timestamptz[] not null default '{}',
  blocked_lease uuid
);
alter table public.inquiry_guard enable row level security;
revoke all on public.inquiry_guard from public, anon, authenticated, service_role;
insert into public.inquiry_guard default values;

create function public.submit_client_inquiry_v2(
  p_idempotency_key uuid, p_name text, p_email text, p_service text,
  p_description text, p_company text, p_timeline text, p_budget text,
  p_consent boolean, p_rate_limit_hash text
)
returns table (inquiry_id uuid, was_created boolean, delivery_status text, created_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  guard public.inquiry_guard%rowtype;
  recent timestamptz[];
  stamp timestamptz;
begin
  -- The original insert locks the IP bucket. Any later exception rolls it back.
  select * into strict inquiry_id, was_created, delivery_status, created_at
  from public.submit_client_inquiry(p_idempotency_key, p_name, p_email, p_service,
    p_description, p_company, p_timeline, p_budget, p_consent, p_rate_limit_hash);
  if was_created then
    select * into strict guard from public.inquiry_guard for update;
    stamp := clock_timestamp();
    select array(select t from unnest(l.accepted_at) t where t > stamp - interval '1 hour')
      into strict recent from public.client_inquiry_rate_limits l where l.ip_hash = p_rate_limit_hash;
    if cardinality(recent) >= 5 then
      raise exception 'INQUIRY_RATE_LIMITED';
    end if;
    guard.submissions := array(select t from unnest(guard.submissions) t where t > stamp - interval '24 hours');
    if cardinality(guard.submissions) >= guard.submission_limit then
      raise exception 'INQUIRY_GLOBAL_LIMIT';
    end if;
    update public.client_inquiry_rate_limits set accepted_at = array_append(recent, stamp)
      where ip_hash = p_rate_limit_hash;
    update public.inquiry_guard set submissions = array_append(guard.submissions, stamp);
  end if;
  return next;
end;
$$;

create function public.claim_client_inquiry_delivery_v2(p_inquiry_id uuid, p_lease_token uuid)
returns table (claimed boolean, delivery_status text)
language plpgsql security definer set search_path = ''
as $$
declare
  guard public.inquiry_guard%rowtype;
  stamp timestamptz;
begin
  -- Always lock the inquiry before the singleton, including completion.
  select i.delivery_status into strict delivery_status from public.client_inquiries i
    where i.id = p_inquiry_id for update;
  if delivery_status in ('sending','unknown','sent','recovered') then
    claimed := false;
    return next;
    return;
  end if;
  select * into strict guard from public.inquiry_guard for update;
  stamp := clock_timestamp();
  guard.attempts := array(select t from unnest(guard.attempts) t where t > stamp - interval '24 hours');
  if guard.blocked_lease is not null or cardinality(guard.attempts) >= 20 then
    return query select false, 'blocked'::text;
    return;
  end if;
  select * into strict claimed, delivery_status
    from public.claim_client_inquiry_delivery(p_inquiry_id, p_lease_token);
  if claimed then
    -- One in flight globally. A crash, timeout or failure leaves the circuit open.
    update public.inquiry_guard set attempts = array_append(guard.attempts, stamp),
      blocked_lease = p_lease_token;
  end if;
  return next;
end;
$$;

create function public.finish_inquiry_attempt() returns trigger
language plpgsql set search_path = ''
as $$
begin
  update public.inquiry_guard set blocked_lease = null where blocked_lease = old.delivery_lease_token;
  return new;
end;
$$;
create trigger finish_inquiry_attempt after update of delivery_status on public.client_inquiries
  for each row when (old.delivery_status = 'sending' and new.delivery_status = 'sent')
  execute function public.finish_inquiry_attempt();

revoke all on function public.finish_inquiry_attempt() from public, anon, authenticated, service_role;
revoke all on function public.submit_client_inquiry_v2(uuid,text,text,text,text,text,text,text,boolean,text) from public, anon, authenticated, service_role;
revoke all on function public.claim_client_inquiry_delivery_v2(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.submit_client_inquiry_v2(uuid,text,text,text,text,text,text,text,boolean,text) to service_role;
grant execute on function public.claim_client_inquiry_delivery_v2(uuid,uuid) to service_role;
commit;
