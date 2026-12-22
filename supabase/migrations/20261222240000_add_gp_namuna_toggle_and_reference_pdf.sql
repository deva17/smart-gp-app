alter table public.gp_namuna_records
  add column if not exists is_enabled boolean not null default false,
  add column if not exists reference_pdf_url text,
  add column if not exists reference_pdf_page integer,
  add column if not exists file_urls jsonb not null default '[]'::jsonb;

update public.gp_namuna_records
set is_enabled = true
where status = 'completed' and is_enabled = false;

notify pgrst, 'reload schema';
