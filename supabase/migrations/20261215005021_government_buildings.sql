create table public.gp_government_buildings (
  gram_panchayat_id uuid primary key references public.tenants(id) on delete cascade,
  subdomain text not null unique,
  visible boolean not null default true,
  title text not null default 'शासकीय इमारती',
  subtitle text not null default '',
  villages jsonb not null default '[]'::jsonb check (jsonb_typeof(villages) = 'array'),
  updated_at timestamptz not null default now()
);

create trigger gp_government_buildings_set_updated_at
before update on public.gp_government_buildings
for each row execute function private.set_updated_at();

alter table public.gp_government_buildings enable row level security;

grant select on public.gp_government_buildings to anon, authenticated;
grant insert, update on public.gp_government_buildings to authenticated;

create policy "Public can read government buildings"
on public.gp_government_buildings for select
to anon, authenticated
using (true);

create policy "Tenant operators can create government buildings"
on public.gp_government_buildings for insert
to authenticated
with check (
  (select private.has_tenant_access(gram_panchayat_id))
  and exists (
    select 1
    from public.tenants t
    where t.id = gram_panchayat_id
      and (
        lower(t.domain) = lower(subdomain)
        or lower(t.slug) = lower(subdomain)
        or lower(t.slug || '.smartgpo.in') = lower(subdomain)
      )
  )
);

create policy "Tenant operators can update government buildings"
on public.gp_government_buildings for update
to authenticated
using ((select private.has_tenant_access(gram_panchayat_id)))
with check (
  (select private.has_tenant_access(gram_panchayat_id))
  and exists (
    select 1
    from public.tenants t
    where t.id = gram_panchayat_id
      and (
        lower(t.domain) = lower(subdomain)
        or lower(t.slug) = lower(subdomain)
        or lower(t.slug || '.smartgpo.in') = lower(subdomain)
      )
  )
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'gp-media',
  'gp-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Public can read gp-media"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'gp-media');

create policy "Tenant operators can upload gp-media"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'gp-media'
  and (select private.has_tenant_slug_access((storage.foldername(name))[1]))
);

create policy "Tenant operators can update gp-media"
on storage.objects for update
to authenticated
using (
  bucket_id = 'gp-media'
  and (select private.has_tenant_slug_access((storage.foldername(name))[1]))
)
with check (
  bucket_id = 'gp-media'
  and (select private.has_tenant_slug_access((storage.foldername(name))[1]))
);

create policy "Tenant operators can delete gp-media"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'gp-media'
  and (select private.has_tenant_slug_access((storage.foldername(name))[1]))
);
