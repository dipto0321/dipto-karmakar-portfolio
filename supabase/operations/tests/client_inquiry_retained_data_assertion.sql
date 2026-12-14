do $$
begin
  if (select count(*) from public.client_inquiries) < 1 then
    raise exception 'Rollback test requires a synthetic inquiry to protect';
  end if;
end;
$$;
