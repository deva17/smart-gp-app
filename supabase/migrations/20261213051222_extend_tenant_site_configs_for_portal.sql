alter table public.tenant_site_configs
  add column if not exists panchayat_samiti jsonb not null default '{"mr":"","hi":"","en":""}'::jsonb,
  add column if not exists district jsonb not null default '{"mr":"","hi":"","en":""}'::jsonb,
  add column if not exists state jsonb not null default '{"mr":"","hi":"","en":""}'::jsonb,
  add column if not exists banner jsonb not null default '{"enabled":true,"slides":[]}'::jsonb,
  add column if not exists statistics jsonb not null default '{"enabled":true,"title":{"mr":"","hi":"","en":""},"source":"","cards":[]}'::jsonb,
  add column if not exists citizen_portal jsonb not null default '{"certificateServices":[],"administrativeOfficials":[],"panchayatOfficials":[],"staff":[]}'::jsonb;;
