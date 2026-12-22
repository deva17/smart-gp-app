create table if not exists public.gp_namuna_records (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  namuna_code text not null,
  title_mr text not null,
  title text not null,
  category text not null check (category in ('लेखा', 'कर/वसुली', 'मालमत्ता/कामे', 'अभिलेख')),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  remarks text not null default '',
  evidence_path text,
  evidence_url text,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, namuna_code)
);

create table if not exists public.gp_mspr_assessments (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  campaign_year text not null check (campaign_year = '2026-27'),
  item_code text not null,
  title_mr text not null,
  target_val text not null default '',
  achieved_val text not null default '',
  max_points numeric(5,2) not null check (max_points >= 0),
  self_points numeric(5,2) not null default 0 check (self_points >= 0 and self_points <= max_points),
  status text not null default 'pending' check (status in ('pending', 'submitted', 'verified')),
  resolution_no text not null default '',
  remarks text not null default '',
  evidence_path text,
  evidence_url text,
  population_group text not null default '0-2000' check (population_group in ('0-2000', '2001-5000', '5000+')),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, campaign_year, item_code)
);

create index if not exists gp_namuna_records_tenant_status_idx
  on public.gp_namuna_records (tenant_id, status);
create index if not exists gp_mspr_assessments_tenant_year_idx
  on public.gp_mspr_assessments (tenant_id, campaign_year);

alter table public.gp_namuna_records enable row level security;
alter table public.gp_mspr_assessments enable row level security;

grant select, insert, update on public.gp_namuna_records to authenticated;
grant select, insert, update on public.gp_mspr_assessments to authenticated;

create policy "Assigned operators read Namuna records"
on public.gp_namuna_records for select to authenticated
using ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators insert Namuna records"
on public.gp_namuna_records for insert to authenticated
with check ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators update Namuna records"
on public.gp_namuna_records for update to authenticated
using ((select private.has_tenant_access(tenant_id)))
with check ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators read MSPR assessments"
on public.gp_mspr_assessments for select to authenticated
using ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators insert MSPR assessments"
on public.gp_mspr_assessments for insert to authenticated
with check ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators update MSPR assessments"
on public.gp_mspr_assessments for update to authenticated
using ((select private.has_tenant_access(tenant_id)))
with check ((select private.has_tenant_access(tenant_id)));

update storage.buckets
set allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/avif'],
    file_size_limit = 15728640
where id = 'tenant-media';
