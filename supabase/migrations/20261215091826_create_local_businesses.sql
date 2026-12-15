create table public.gp_local_businesses (
  id uuid primary key default gen_random_uuid(),
  gram_panchayat_id uuid not null references public.tenants(id) on delete cascade,
  subdomain text not null,
  category text not null,
  business_name text not null,
  subtitle text not null default '—',
  contact_number text not null default '—',
  address_or_ward text not null default '—',
  photo_url text not null default '—',
  valid_until date,
  visible boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create index gp_local_businesses_subdomain_sort_order_idx
  on public.gp_local_businesses (subdomain, sort_order);
create index gp_local_businesses_gram_panchayat_sort_order_idx
  on public.gp_local_businesses (gram_panchayat_id, sort_order);

create trigger gp_local_businesses_set_updated_at
before update on public.gp_local_businesses
for each row execute function private.set_updated_at();

alter table public.gp_local_businesses enable row level security;

grant select on public.gp_local_businesses to anon, authenticated;
grant insert, update, delete on public.gp_local_businesses to authenticated;

create policy "Public can read visible local businesses"
on public.gp_local_businesses for select
to anon, authenticated
using (visible);

create policy "Tenant operators can read all local businesses"
on public.gp_local_businesses for select
to authenticated
using ((select private.has_tenant_access(gram_panchayat_id)));

create policy "Tenant operators can create local businesses"
on public.gp_local_businesses for insert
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

create policy "Tenant operators can update local businesses"
on public.gp_local_businesses for update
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

create policy "Tenant operators can delete local businesses"
on public.gp_local_businesses for delete
to authenticated
using ((select private.has_tenant_access(gram_panchayat_id)));

create policy "Tenant operators can upload local business photos"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'gp-media'
  and exists (
    select 1
    from public.tenants t
    where t.id::text = (storage.foldername(name))[1]
      and (select private.has_tenant_access(t.id))
  )
);
