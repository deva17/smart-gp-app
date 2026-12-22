alter table public.gp_namuna_records
  add column if not exists category text not null default 'अभिलेख',
  add column if not exists status text not null default 'pending',
  add column if not exists remarks text not null default '',
  add column if not exists evidence_path text,
  add column if not exists evidence_url text,
  add column if not exists updated_at timestamptz not null default now();

notify pgrst, 'reload schema';
