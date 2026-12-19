begin;
drop function public.get_owner_inquiry(uuid);
drop function public.list_owner_inquiries(text,text,text,integer,integer);
drop function inquiry_admin.require_owner();
drop table inquiry_admin.owner;
drop schema inquiry_admin;
commit;
