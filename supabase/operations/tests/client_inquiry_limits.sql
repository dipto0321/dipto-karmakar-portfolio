do $$
declare
  candidate uuid;
  active public.client_inquiries%rowtype;
begin
  if not exists (select from public.inquiry_guard where cardinality(submissions)=100
      and cardinality(attempts)=20 and blocked_lease is not null) then
    raise exception 'Concurrent reservations exceeded or missed the boundary';
  end if;
  select * into strict active from public.client_inquiries where delivery_status='sending';
  perform public.set_client_inquiry_delivery(active.id,active.delivery_lease_token,'sent',null);
  select id into strict candidate from public.client_inquiries where delivery_status='pending' limit 1;
  if (select delivery_status from public.claim_client_inquiry_delivery_v2(candidate,gen_random_uuid())) <> 'blocked'
    or exists (select from public.inquiry_guard where blocked_lease is not null) then
    raise exception 'Attempt 21 must be denied even with a closed breaker';
  end if;
  update public.inquiry_guard set attempts[1]=now()-interval '25 hours',
    submissions=array[now()-interval '25 hours'], submission_limit=1;
  if not (select claimed from public.claim_client_inquiry_delivery_v2(candidate,gen_random_uuid())) then
    raise exception 'Expired attempt did not free capacity';
  end if;
  perform public.submit_client_inquiry_v2(gen_random_uuid(),'Synthetic Client','quota@example.test',
    'other','Synthetic submission after quota expiry.',null,null,null,true,repeat('d',64));
  begin
    perform public.submit_client_inquiry_v2(gen_random_uuid(),'Synthetic Client','quota@example.test',
      'other','Synthetic submission after quota expiry.',null,null,null,true,repeat('d',64));
    raise exception 'Configured limit ignored' using errcode='P0003';
  exception when raise_exception then
    if sqlerrm <> 'INQUIRY_GLOBAL_LIMIT' then raise; end if;
  end;
end;
$$;
