-- Keep intake disabled. Do not restore legacy service grants.
begin;
drop trigger finish_inquiry_attempt on public.client_inquiries;
drop function public.finish_inquiry_attempt();
drop function public.claim_client_inquiry_delivery_v2(uuid,uuid);
drop function public.submit_client_inquiry_v2(uuid,text,text,text,text,text,text,text,boolean,text);
drop table public.inquiry_guard;
alter table public.client_inquiry_rate_limits drop column accepted_at;
commit;
