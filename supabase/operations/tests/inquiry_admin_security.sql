begin;
insert into auth.users values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222');
insert into auth.sessions values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111',null),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222',null),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','11111111-1111-4111-8111-111111111111',now()-interval '1 day');
insert into inquiry_admin.owner(user_id) values ('11111111-1111-4111-8111-111111111111');

insert into public.client_inquiries(id,idempotency_key,name,email,service,description,company,consent_version,created_at)
select gen_random_uuid(),gen_random_uuid(),'Fixture owner test '||n,'synthetic@example.test','other',
  'Synthetic fixture description','Fixture owner test company','inquiry-privacy-v1',now()-n*interval '1 minute'
from generate_series(1,23) n;
insert into public.client_inquiries(id,idempotency_key,name,email,service,description,company,consent_version,expires_at)
values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd',gen_random_uuid(),'Expired fixture','expired@example.test','other',
  'Synthetic expired description',null,'inquiry-privacy-v1',now()-interval '1 day');

set local role anon;
do $$ begin
  begin perform public.list_owner_inquiries(); raise exception 'anon list allowed';
  exception when insufficient_privilege then null; end;
  begin perform public.get_owner_inquiry('dddddddd-dddd-4ddd-8ddd-dddddddddddd'); raise exception 'anon detail allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$ begin
  begin perform public.list_owner_inquiries(); raise exception 'service_role list allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","session_id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"}',true);
do $$ begin
  begin perform public.list_owner_inquiries(); raise exception 'non-owner list allowed';
  exception when insufficient_privilege then null; end;
  begin perform public.get_owner_inquiry('dddddddd-dddd-4ddd-8ddd-dddddddddddd'); raise exception 'non-owner detail allowed';
  exception when insufficient_privilege then null; end;
  begin perform * from public.client_inquiries; raise exception 'table read allowed';
  exception when insufficient_privilege then null; end;
  begin perform * from inquiry_admin.owner; raise exception 'owner config readable';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","session_id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}',true);
do $$
declare
  result jsonb;
  item jsonb;
begin
  result := public.list_owner_inquiries('Fixture owner test','other','pending',7,0);
  if jsonb_array_length(result->'rows') <> 21 then raise exception 'first page incorrect'; end if;
  item := result->'rows'->0;
  if item ? 'email' or item ? 'description' or item ? 'delivery_lease_token' then raise exception 'list exposed excess data'; end if;
  item := public.get_owner_inquiry((item->>'id')::uuid);
  if item->>'email' <> 'synthetic@example.test' or item ? 'delivery_lease_token' or item ? 'idempotency_key' then
    raise exception 'detail field allowlist incorrect';
  end if;
  result := public.list_owner_inquiries('Fixture owner test','other','pending',7,1);
  if jsonb_array_length(result->'rows') <> 3 then raise exception 'second page incorrect'; end if;
  if public.get_owner_inquiry('dddddddd-dddd-4ddd-8ddd-dddddddddddd') is not null then raise exception 'expired row exposed'; end if;
  if jsonb_array_length(public.list_owner_inquiries('Fixture owner test','modernization','',0,0)->'rows') <> 0 then raise exception 'service filter failed'; end if;
  begin perform public.list_owner_inquiries('', '', '', 0, 900); raise exception 'unbounded page';
  exception when invalid_parameter_value then null; end;
  begin perform * from public.client_inquiries; raise exception 'owner direct table read allowed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","session_id":"cccccccc-cccc-4ccc-8ccc-cccccccccccc"}',true);
do $$ begin
  begin perform public.list_owner_inquiries(); raise exception 'expired session allowed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","session_id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","is_anonymous":true}',true);
do $$ begin
  begin perform public.list_owner_inquiries(); raise exception 'anonymous owner session allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
delete from auth.sessions where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","session_id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}',true);
do $$ begin
  begin perform public.list_owner_inquiries(); raise exception 'revoked session allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
