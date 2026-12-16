do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'gp_store_records'
      and column_name = 'data'
  ) and not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'gp_store_records'
      and column_name = 'payload'
  ) then
    alter table public.gp_store_records rename column data to payload;
  elsif not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'gp_store_records'
      and column_name = 'payload'
  ) then
    raise exception 'gp_store_records.payload column is missing';
  end if;
end
$$;
