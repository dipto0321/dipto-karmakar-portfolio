do $$
begin
  if (select tagline from public.hero_content where id = 1) <> 'Synthetic intervening CMS edit' then
    raise exception 'Rollback overwrote an intervening CMS edit';
  end if;
  if (select role from public.experiences where id = 'myze-senior-frontend-engineer') <> 'Senior Frontend Engineer' then
    raise exception 'Rollback changed another migrated row after detecting a conflict';
  end if;
end;
$$;
