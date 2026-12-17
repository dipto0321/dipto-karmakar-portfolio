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
  if has_function_privilege('anon', 'public.submit_client_inquiry_v2(uuid,text,text,text,text,text,text,text,boolean,text)', 'execute')
    or has_function_privilege('authenticated', 'public.submit_client_inquiry_v2(uuid,text,text,text,text,text,text,text,boolean,text)', 'execute')
    or not has_function_privilege('service_role', 'public.submit_client_inquiry_v2(uuid,text,text,text,text,text,text,text,boolean,text)', 'execute') then
    raise exception 'Inquiry submit RPC grants are broader than intended';
  end if;
  if has_function_privilege('anon', 'public.set_client_inquiry_delivery(uuid,uuid,text,text)', 'execute')
    or has_function_privilege('authenticated', 'public.set_client_inquiry_delivery(uuid,uuid,text,text)', 'execute')
    or not has_function_privilege('service_role', 'public.set_client_inquiry_delivery(uuid,uuid,text,text)', 'execute') then
    raise exception 'Notification update RPC grants are broader than intended';
  end if;
  if has_function_privilege('anon', 'public.claim_client_inquiry_delivery_v2(uuid,uuid)', 'execute')
    or has_function_privilege('authenticated', 'public.claim_client_inquiry_delivery_v2(uuid,uuid)', 'execute')
    or not has_function_privilege('service_role', 'public.claim_client_inquiry_delivery_v2(uuid,uuid)', 'execute') then
    raise exception 'Notification claim RPC grants are broader than intended';
  end if;
  if has_function_privilege('anon', 'public.owner_reconcile_client_inquiry_delivery(uuid,text)', 'execute')
    or has_function_privilege('authenticated', 'public.owner_reconcile_client_inquiry_delivery(uuid,text)', 'execute')
    or has_function_privilege('service_role', 'public.owner_reconcile_client_inquiry_delivery(uuid,text)', 'execute') then
    raise exception 'Owner notification recovery RPC is exposed to an API role';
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
  claim_allowed boolean;
  claim_status text;
  recovery_id uuid;
  first_lease constant uuid := '21e3cffc-7ae5-49c2-a4c1-9705c8a5cf21';
  recovery_key constant uuid := '61e3cffc-7ae5-49c2-a4c1-9705c8a5cf21';
begin
  select inquiry_id, was_created, delivery_status
  into first_id, created, status
  from public.submit_client_inquiry_v2(
    inquiry_key, 'Synthetic Client', 'client@example.test', 'modernization',
    'A synthetic request for integration testing.', null, null, null, true, repeat('a', 64)
  );
  if first_id is null or not created or status <> 'pending' then
    raise exception 'Expected a new inquiry to be stored with pending notification';
  end if;

  begin
    perform * from public.submit_client_inquiry_v2(
      inquiry_key, 'Synthetic Client', 'client@example.test', 'modernization',
      'Changed payload under an existing idempotency key.', null, null, null, true, repeat('a', 64)
    );
    raise exception 'Expected changed idempotent content to be rejected' using errcode = 'P0004';
  exception
    when sqlstate '22023' then null;
  end;

  begin
    perform * from public.submit_client_inquiry_v2(
      gen_random_uuid(), 'Synthetic Client', 'client@example.test', 'other',
      'A request without the required consent.', null, null, null, false, repeat('d', 64)
    );
    raise exception 'Expected missing consent to be rejected' using errcode = 'P0004';
  exception
    when sqlstate '22023' then null;
  end;

  select inquiry_id, was_created, delivery_status
  into retry_id, created, status
  from public.submit_client_inquiry_v2(
    inquiry_key, 'Synthetic Client', 'client@example.test', 'modernization',
    'A synthetic request for integration testing.', null, null, null, true, repeat('b', 64)
  );
  if retry_id <> first_id or created or status <> 'pending' then
    raise exception 'Idempotent retry created a duplicate or returned a different inquiry';
  end if;

  select claimed, delivery_status into claim_allowed, claim_status
  from public.claim_client_inquiry_delivery_v2(first_id, first_lease);
  if not claim_allowed or claim_status <> 'sending' then
    raise exception 'Expected exactly one notification claim';
  end if;

  select claimed, delivery_status into claim_allowed, claim_status
  from public.claim_client_inquiry_delivery_v2(
    first_id, '31e3cffc-7ae5-49c2-a4c1-9705c8a5cf21'
  );
  if claim_allowed or claim_status <> 'sending' then
    raise exception 'A concurrent request acquired an active notification lease';
  end if;

  perform public.set_client_inquiry_delivery(first_id, first_lease, 'sent', null);
  perform public.set_client_inquiry_delivery(
    first_id, first_lease, 'failed', 'provider_rejected'
  );
  select inquiry_id, was_created, delivery_status
  into retry_id, created, status
  from public.submit_client_inquiry_v2(
    inquiry_key, 'Synthetic Client', 'client@example.test', 'modernization',
    'A synthetic request for integration testing.', null, null, null, true, repeat('b', 64)
  );
  if retry_id <> first_id or created or status <> 'sent' then
    raise exception 'Idempotent retry did not preserve notification state';
  end if;

  for request_number in 1..5 loop
    select inquiry_id into recovery_id from public.submit_client_inquiry_v2(
      case when request_number = 1 then recovery_key else gen_random_uuid() end,
      'Synthetic Client', 'client@example.test', 'other',
      'A separate synthetic request for rate-limit testing.', null, null, null, true, repeat('c', 64)
    );
  end loop;

  begin
    perform * from public.submit_client_inquiry_v2(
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

set role service_role;
do $$
declare
  recovery_id uuid;
  lease_id constant uuid := '41e3cffc-7ae5-49c2-a4c1-9705c8a5cf21';
  retry_allowed boolean;
  current_status text;
begin
  select inquiry_id into recovery_id from public.submit_client_inquiry_v2(
    '61e3cffc-7ae5-49c2-a4c1-9705c8a5cf21', 'Synthetic Client',
    'client@example.test', 'other',
    'A separate synthetic request for rate-limit testing.', null, null, null,
    true, repeat('c', 64)
  );
  select claimed into retry_allowed
  from public.claim_client_inquiry_delivery_v2(recovery_id, lease_id);
  if not retry_allowed then
    raise exception 'Expected notification claim before uncertain outcome';
  end if;
  perform public.set_client_inquiry_delivery(
    recovery_id, lease_id, 'unknown', 'provider_timeout'
  );
  select claimed, delivery_status into retry_allowed, current_status
  from public.claim_client_inquiry_delivery_v2(
    recovery_id, '51e3cffc-7ae5-49c2-a4c1-9705c8a5cf21'
  );
  if retry_allowed or current_status <> 'unknown' then
    raise exception 'Unknown provider outcome must wait for owner reconciliation';
  end if;
end;
$$;
reset role;

do $$
declare
  recovery_id uuid;
begin
  select id into recovery_id from public.client_inquiries
  where delivery_status = 'unknown'
  order by created_at desc limit 1;
  if not public.owner_reconcile_client_inquiry_delivery(
    recovery_id, 'owner_followed_up'
  ) then
    raise exception 'Owner recovery did not resolve the pending synthetic inquiry';
  end if;
  if (select delivery_status from public.client_inquiries where id = recovery_id)
    <> 'recovered' then
    raise exception 'Owner recovery did not preserve a distinct recovered state';
  end if;
end;
$$;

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

-- Unknown delivery must block even an unrelated pending inquiry after reconciliation.
do $$
declare
  candidate uuid;
begin
  if has_table_privilege('service_role','public.inquiry_guard','update')
    or has_table_privilege('anon','public.inquiry_guard','select')
    or has_function_privilege('service_role','public.submit_client_inquiry(uuid,text,text,text,text,text,text,text,boolean,text)','execute')
    or has_function_privilege('service_role','public.claim_client_inquiry_delivery(uuid,uuid)','execute') then
    raise exception 'Guard bypass available';
  end if;
  select id into strict candidate from public.client_inquiries where delivery_status='pending' limit 1;
  if (select delivery_status from public.claim_client_inquiry_delivery_v2(candidate,gen_random_uuid())) <> 'blocked'
    or (select cardinality(submissions) from public.inquiry_guard) <> 6 then
    raise exception 'Breaker or duplicate accounting failed';
  end if;
  -- Simulate owner reset and reserve only one remaining slot for concurrent claims.
  update public.inquiry_guard set blocked_lease=null, attempts=array_fill(now(),array[19]);
end;
$$;
