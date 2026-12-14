-- Remove the inquiry schema only when no submitted leads remain.
-- Export or retain every lead before any separately approved data deletion.
begin;

do $$
declare
  scheduled_job record;
begin
  if exists (select 1 from public.client_inquiries limit 1) then
    raise exception 'Client inquiries exist; refusing destructive rollback. Export and reconcile them first.';
  end if;

  if to_regclass('cron.job') is not null then
    for scheduled_job in
      execute 'select jobid from cron.job where jobname = $1'
      using 'purge-expired-client-inquiries'
    loop
      execute 'select cron.unschedule($1)' using scheduled_job.jobid;
    end loop;
  end if;
end;
$$;

drop function public.purge_expired_client_inquiries();
drop function public.owner_reconcile_client_inquiry_delivery(uuid, text);
drop function public.claim_client_inquiry_delivery(uuid, uuid);
drop function public.set_client_inquiry_delivery(uuid, uuid, text, text);
drop function public.submit_client_inquiry(uuid, text, text, text, text, text, text, text, boolean, text);
drop table public.client_inquiry_rate_limits;
drop table public.client_inquiries;

commit;
