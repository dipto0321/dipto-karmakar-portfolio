do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.client_inquiries'::regclass)
    or not (select relrowsecurity from pg_class where oid = 'public.client_inquiry_rate_limits'::regclass) then
    raise exception 'Row-level security is not enabled for inquiry tables';
  end if;
  if has_table_privilege('anon', 'public.client_inquiries', 'select')
    or has_table_privilege('anon', 'public.client_inquiries', 'insert')
    or has_table_privilege('authenticated', 'public.client_inquiries', 'select')
    or has_table_privilege('service_role', 'public.client_inquiries', 'select')
    or has_table_privilege('service_role', 'public.client_inquiries', 'insert') then
    raise exception 'Inquiry table grants are broader than intended';
  end if;
  if has_table_privilege('anon', 'public.client_inquiry_rate_limits', 'select')
    or has_table_privilege('authenticated', 'public.client_inquiry_rate_limits', 'select')
    or has_table_privilege('service_role', 'public.client_inquiry_rate_limits', 'select') then
    raise exception 'Rate-limit table is readable by an API role';
  end if;
  if has_function_privilege('anon', 'public.submit_client_inquiry(uuid,text,text,text,text,text,text,text,boolean,text)', 'execute')
    or has_function_privilege('authenticated', 'public.submit_client_inquiry(uuid,text,text,text,text,text,text,text,boolean,text)', 'execute')
    or not has_function_privilege('service_role', 'public.submit_client_inquiry(uuid,text,text,text,text,text,text,text,boolean,text)', 'execute') then
    raise exception 'Inquiry submit RPC grants are broader than intended';
  end if;
  if has_function_privilege('anon', 'public.set_client_inquiry_delivery(uuid,text,text)', 'execute')
    or has_function_privilege('authenticated', 'public.set_client_inquiry_delivery(uuid,text,text)', 'execute')
    or not has_function_privilege('service_role', 'public.set_client_inquiry_delivery(uuid,text,text)', 'execute') then
    raise exception 'Notification update RPC grants are broader than intended';
  end if;
end;
$$;

set role service_role;

do $$
declare
  inquiry_key constant uuid := '83e1cffc-7ae5-49c2-a4c1-9705c8a5cf21';
  first_id uuid;
  retry_id uuid;
  created boolean;
  status text;
  request_number integer;
begin
  select inquiry_id, was_created, delivery_status
  into first_id, created, status
  from public.submit_client_inquiry(
    inquiry_key, 'Synthetic Client', 'client@example.test', 'modernization',
    'A synthetic request for integration testing.', null, null, null, true, repeat('a', 64)
  );
  if first_id is null or not created or status <> 'pending' then
    raise exception 'Expected a new inquiry to be stored with pending notification';
  end if;

  begin
    perform * from public.submit_client_inquiry(
      inquiry_key, 'Synthetic Client', 'client@example.test', 'modernization',
      'Changed payload under an existing idempotency key.', null, null, null, true, repeat('a', 64)
    );
    raise exception 'Expected changed idempotent content to be rejected' using errcode = 'P0004';
  exception
    when sqlstate '22023' then null;
  end;

  begin
    perform * from public.submit_client_inquiry(
      gen_random_uuid(), 'Synthetic Client', 'client@example.test', 'other',
      'A request without the required consent.', null, null, null, false, repeat('d', 64)
    );
    raise exception 'Expected missing consent to be rejected' using errcode = 'P0004';
  exception
    when sqlstate '22023' then null;
  end;

  select inquiry_id, was_created, delivery_status
  into retry_id, created, status
  from public.submit_client_inquiry(
    inquiry_key, 'Synthetic Client', 'client@example.test', 'modernization',
    'A synthetic request for integration testing.', null, null, null, true, repeat('b', 64)
  );
  if retry_id <> first_id or created or status <> 'pending' then
    raise exception 'Idempotent retry created a duplicate or returned a different inquiry';
  end if;

  perform public.set_client_inquiry_delivery(first_id, 'sent', null);
  select inquiry_id, was_created, delivery_status
  into retry_id, created, status
  from public.submit_client_inquiry(
    inquiry_key, 'Synthetic Client', 'client@example.test', 'modernization',
    'A synthetic request for integration testing.', null, null, null, true, repeat('b', 64)
  );
  if retry_id <> first_id or created or status <> 'sent' then
    raise exception 'Idempotent retry did not preserve notification state';
  end if;

  for request_number in 1..5 loop
    perform * from public.submit_client_inquiry(
      gen_random_uuid(), 'Synthetic Client', 'client@example.test', 'other',
      'A separate synthetic request for rate-limit testing.', null, null, null, true, repeat('c', 64)
    );
  end loop;

  begin
    perform * from public.submit_client_inquiry(
      gen_random_uuid(), 'Synthetic Client', 'client@example.test', 'other',
      'One request beyond the synthetic limit.', null, null, null, true, repeat('c', 64)
    );
    raise exception 'Expected rate limiter to reject the sixth request' using errcode = 'P0003';
  exception
    when sqlstate 'P0001' then null;
  end;
end;
$$;

reset role;

do $$
begin
  if (select count(*) from public.client_inquiries) <> 6 then
    raise exception 'Expected the idempotent retry not to create an extra inquiry';
  end if;
  if (select count(*) from public.client_inquiry_rate_limits) <> 2 then
    raise exception 'Expected separate hashed rate-limit buckets for the synthetic clients';
  end if;
  if (select expires_at <= created_at from public.client_inquiries order by created_at limit 1) then
    raise exception 'New inquiry unexpectedly has an expired retention time';
  end if;
end;
$$;

insert into public.client_inquiries (
  idempotency_key, name, email, service, description, consent_version, created_at, expires_at
) values (
  gen_random_uuid(), 'Expired Fixture', 'expired@example.test', 'other',
  'Expired synthetic fixture for the retention purge test.', 'inquiry-privacy-v1',
  now() - interval '181 days', now() - interval '1 day'
);

do $$
declare
  removed integer;
begin
  removed := public.purge_expired_client_inquiries();
  if removed <> 1 then
    raise exception 'Retention purge did not remove exactly the expired test inquiry';
  end if;
end;
$$;
