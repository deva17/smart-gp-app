create table public.global_website_config (
  id text primary key check (id = 'default'),
  admin_officers jsonb not null default '[]'::jsonb
    check (jsonb_typeof(admin_officers) = 'array'),
  updated_at timestamptz not null default now()
);

create trigger global_website_config_set_updated_at
before update on public.global_website_config
for each row execute function private.set_updated_at();

insert into public.global_website_config (id, admin_officers)
select
  'default',
  case
    when jsonb_typeof(c.banner #> '{websiteManager,adminOfficers}') = 'array'
      then c.banner #> '{websiteManager,adminOfficers}'
    when jsonb_typeof(c.citizen_portal -> 'administrativeOfficials') = 'array'
      then (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'id', person.value ->> 'id',
              'photoUrl', person.value ->> 'photoUrl',
              'name', person.value ->> 'name',
              'designation', person.value ->> 'role',
              'visible', true
            )
            order by person.ordinality
          ),
          '[]'::jsonb
        )
        from jsonb_array_elements(c.citizen_portal -> 'administrativeOfficials')
          with ordinality as person(value, ordinality)
      )
    else '[]'::jsonb
  end
from public.tenants t
join public.tenant_site_configs c on c.tenant_id = t.id
where t.slug = 'baudhnagar'
on conflict (id) do nothing;

insert into public.global_website_config (id, admin_officers)
values ('default', '[]'::jsonb)
on conflict (id) do nothing;

alter table public.global_website_config enable row level security;

grant select on public.global_website_config to anon, authenticated;
grant insert, update on public.global_website_config to authenticated;

create policy "Public can read global website officials"
on public.global_website_config for select
to anon, authenticated
using (true);

create or replace function private.can_edit_global_website_config()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.global_role in ('super_admin', 'operator')
  );
$$;

revoke all on function private.can_edit_global_website_config() from public, anon, authenticated;
grant execute on function private.can_edit_global_website_config() to authenticated;

create policy "Active operators can insert global website officials"
on public.global_website_config for insert
to authenticated
with check ((select private.can_edit_global_website_config()));

create policy "Active operators can update global website officials"
on public.global_website_config for update
to authenticated
using ((select private.can_edit_global_website_config()))
with check ((select private.can_edit_global_website_config()));
