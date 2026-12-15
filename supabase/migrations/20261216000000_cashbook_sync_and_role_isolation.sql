alter table public.tenant_operators
  add column if not exists cashbook_role text
  check (cashbook_role is null or cashbook_role in ('officer', 'samanya_operator', 'pani_operator'));

create table if not exists public.gp_ten_day_cashbook_entries (
  id uuid primary key default gen_random_uuid(),
  gram_panchayat_id text,
  tenant_slug text not null default 'baudhnagar',
  fund_type text not null check (fund_type in ('samanya', 'pani', 'finance15')),
  month_key text not null,
  slot_key text not null check (slot_key in ('1-10', '11-20', '21-end')),
  receipt_range text default '—',
  collections jsonb not null default '{}'::jsonb,
  bank_deposits jsonb not null default '[]'::jsonb,
  expenses jsonb not null default '[]'::jsonb,
  cheque_expenses jsonb not null default '[]'::jsonb,
  status text not null default 'submitted',
  submitted_by text,
  updated_at timestamptz not null default now(),
  unique (tenant_slug, fund_type, month_key, slot_key)
);

create table if not exists public.gp_cashbook_opening_balances (
  id uuid primary key default gen_random_uuid(),
  gram_panchayat_id text,
  tenant_slug text not null default 'baudhnagar',
  fund_type text not null check (fund_type in ('samanya', 'pani', 'finance15')),
  month_key text not null,
  opening_balance numeric(14,2) not null default 0,
  updated_at timestamptz not null default now(),
  unique (tenant_slug, fund_type, month_key)
);

create table if not exists public.gp_store_records (
  id uuid primary key default gen_random_uuid(),
  tenant_slug text not null,
  gram_panchayat_id text not null,
  client_tx_id text not null,
  collection text not null check (collection in ('transactions', 'fundOpenings', 'namuna8', 'taxPayments')),
  data jsonb not null,
  normalized_property_number text,
  revision_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  unique (tenant_slug, collection, client_tx_id)
);

create index if not exists gp_store_records_tenant_collection_idx
  on public.gp_store_records (tenant_slug, collection, updated_at);

create or replace function private.has_cashbook_access(
  target_slug text,
  target_fund_type text,
  require_officer boolean default false
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tenants t
    where t.slug = target_slug
      and t.is_active = true
      and (
        private.is_super_admin()
        or exists (
          select 1
          from public.tenant_operators op
          join public.user_profiles p on p.id = op.user_id
          where op.user_id = (select auth.uid())
            and op.tenant_id = t.id
            and op.is_active = true
            and p.is_active = true
            and (
              op.role = 'tenant_admin'
              or op.cashbook_role = 'officer'
              or (
                not require_officer
                and target_fund_type in ('samanya', 'pani')
                and op.cashbook_role = target_fund_type || '_operator'
              )
            )
        )
      )
  );
$$;

revoke all on function private.has_cashbook_access(text, text, boolean) from public, anon, authenticated;
grant execute on function private.has_cashbook_access(text, text, boolean) to authenticated;

alter table public.gp_ten_day_cashbook_entries enable row level security;
alter table public.gp_cashbook_opening_balances enable row level security;
alter table public.gp_store_records enable row level security;

grant select, insert, update on public.gp_ten_day_cashbook_entries to authenticated;
grant select on public.gp_cashbook_opening_balances to authenticated;
grant insert, update on public.gp_cashbook_opening_balances to authenticated;
grant select, insert, update on public.gp_store_records to authenticated;

do $$
declare
  policy_row record;
begin
  for policy_row in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'gp_ten_day_cashbook_entries',
        'gp_cashbook_opening_balances',
        'gp_store_records'
      )
  loop
    execute format('drop policy %I on %I.%I', policy_row.policyname, policy_row.schemaname, policy_row.tablename);
  end loop;
end;
$$;

create policy "Assigned roles can read matching ten day cashbook entries"
on public.gp_ten_day_cashbook_entries for select
to authenticated
using (private.has_cashbook_access(tenant_slug, fund_type, false));

create policy "Assigned roles can insert matching ten day cashbook entries"
on public.gp_ten_day_cashbook_entries for insert
to authenticated
with check (private.has_cashbook_access(tenant_slug, fund_type, false));

create policy "Assigned roles can update matching ten day cashbook entries"
on public.gp_ten_day_cashbook_entries for update
to authenticated
using (private.has_cashbook_access(tenant_slug, fund_type, false))
with check (private.has_cashbook_access(tenant_slug, fund_type, false));

create policy "Officers can read cashbook opening balances"
on public.gp_cashbook_opening_balances for select
to authenticated
using (private.has_cashbook_access(tenant_slug, fund_type, true));

create policy "Officers can insert cashbook opening balances"
on public.gp_cashbook_opening_balances for insert
to authenticated
with check (private.has_cashbook_access(tenant_slug, fund_type, true));

create policy "Officers can update cashbook opening balances"
on public.gp_cashbook_opening_balances for update
to authenticated
using (private.has_cashbook_access(tenant_slug, fund_type, true))
with check (private.has_cashbook_access(tenant_slug, fund_type, true));

create policy "Officers can read GP store records"
on public.gp_store_records for select
to authenticated
using (private.has_cashbook_access(tenant_slug, null, true));

create policy "Officers can insert GP store records"
on public.gp_store_records for insert
to authenticated
with check (private.has_cashbook_access(tenant_slug, null, true));

create policy "Officers can update GP store records"
on public.gp_store_records for update
to authenticated
using (private.has_cashbook_access(tenant_slug, null, true))
with check (private.has_cashbook_access(tenant_slug, null, true));
