do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'gp_namuna_records'
      and column_name = 'code'
  ) and not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'gp_namuna_records'
      and column_name = 'namuna_code'
  ) then
    alter table public.gp_namuna_records rename column code to namuna_code;
  end if;
end;
$$;

alter table public.gp_namuna_records
  add column if not exists namuna_code text,
  add column if not exists title_mr text,
  add column if not exists title text;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'gp_namuna_records'
      and column_name = 'code'
  ) then
    execute 'update public.gp_namuna_records set namuna_code = coalesce(namuna_code, code)';
  end if;
end;
$$;

update public.gp_namuna_records
set title_mr = coalesce(nullif(title_mr, ''), title, '')
where title_mr is null or title_mr = '';

alter table public.gp_namuna_records
  alter column namuna_code set not null,
  alter column title_mr set not null;

create unique index if not exists gp_namuna_records_tenant_code_uidx
  on public.gp_namuna_records (tenant_id, namuna_code);

notify pgrst, 'reload schema';
