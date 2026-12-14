do $$
begin
  if (select count(*) from public.experiences) <> 10 then
    raise exception 'Positioning migration must preserve every career row';
  end if;
  if (select role from public.experiences where id = 'myze-senior-frontend-engineer') <> 'Senior Frontend Engineer'
    or (select role from public.experiences where id = 'proptechcore-senior-frontend-engineer') <> 'Senior Frontend Engineer'
    or (select role from public.experiences where id = 'kiwibot-senior-frontend-engineer') <> 'Full-Stack Developer' then
    raise exception 'Expected cleaned, historically accurate role titles';
  end if;
  if (select impact[1] from public.experiences where id = 'unipolar-software-developer') not like '%100 packaging machines%' then
    raise exception 'Expected verified packaging-machine scope to remain';
  end if;
  if (select sort_order from public.projects where title = 'diptokarmakar.me') <> 99 then
    raise exception 'Expected the portfolio project to follow other engineering projects';
  end if;
end;
$$;
