begin;

-- Empty by default. Only the database owner can provision the single owner ID.
create schema inquiry_admin;
revoke all on schema inquiry_admin from public, anon, authenticated, service_role;
create table inquiry_admin.owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null references auth.users(id) on delete cascade
);
alter table inquiry_admin.owner enable row level security;
revoke all on inquiry_admin.owner from public, anon, authenticated, service_role;

create function inquiry_admin.require_owner()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from inquiry_admin.owner o
    join auth.sessions s on s.user_id = o.user_id
    where o.user_id = auth.uid()
      and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false'
      and s.id::text = auth.jwt()->>'session_id'
      and (s.not_after is null or s.not_after > now())
  ) then
    raise exception 'INQUIRY_ACCESS_DENIED' using errcode = '42501';
  end if;
end;
$$;
revoke all on function inquiry_admin.require_owner() from public, anon, authenticated, service_role;

create function public.list_owner_inquiries(
  p_search text default '', p_service text default '', p_status text default '',
  p_days integer default 0, p_page integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  perform inquiry_admin.require_owner();
  if p_search is null or char_length(p_search) > 120 or p_service is null
    or p_service not in ('', 'modernization', 'product_mvp', 'backend_api_integrations', 'b2b_partnership', 'other')
    or p_status is null or p_status not in ('', 'pending', 'sending', 'sent', 'failed', 'unknown', 'not_configured', 'recovered')
    or p_days is null or p_days not in (0, 7, 30, 90)
    or p_page is null or p_page not between 0 and 899 then
    raise exception 'INQUIRY_FILTER_INVALID' using errcode = '22023';
  end if;
  with active as (
    select id, name, company, service, delivery_status, created_at
    from public.client_inquiries where expires_at > now()
  ), filtered as (
    select * from active
    where (p_service = '' or service = p_service)
      and (p_status = '' or delivery_status = p_status)
      and (p_days = 0 or created_at >= now() - pg_catalog.make_interval(days => p_days))
      and (p_search = '' or position(lower(p_search) in lower(name || ' ' || coalesce(company, ''))) > 0)
  ), page as (
    select * from filtered order by created_at desc, id desc
    limit 21 offset p_page * 20
  )
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc, id desc) from page), '[]'::jsonb),
    'counts', coalesce((select jsonb_object_agg(delivery_status, total) from
      (select delivery_status, count(*) as total from active group by delivery_status) counts), '{}'::jsonb)
  ) into result;
  return result;
end;
$$;

create function public.get_owner_inquiry(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  perform inquiry_admin.require_owner();
  select to_jsonb(detail) into result from (
    select id, name, email, company, service, description, timeline, budget,
      consent_version, consented_at, created_at, expires_at, delivery_status,
      delivery_attempts, delivery_failure_code
    from public.client_inquiries where id = p_id and expires_at > now()
  ) detail;
  return result;
end;
$$;

revoke all on function public.list_owner_inquiries(text,text,text,integer,integer) from public, anon, authenticated, service_role;
revoke all on function public.get_owner_inquiry(uuid) from public, anon, authenticated, service_role;
grant execute on function public.list_owner_inquiries(text,text,text,integer,integer) to authenticated;
grant execute on function public.get_owner_inquiry(uuid) to authenticated;
commit;
