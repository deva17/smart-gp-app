-- Private schema for internal security/trigger helpers (not exposed via Data API)
create schema if not exists private;

-- Generic updated_at trigger function
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Tenants (subdomains / villages)
create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  domain text not null unique,
  name jsonb not null,
  subtitle jsonb not null default '{}'::jsonb,
  village_name jsonb not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger tenants_set_updated_at
before update on public.tenants
for each row execute function private.set_updated_at();

-- 2. User profiles (linked 1:1 with auth.users)
create table public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  full_name text not null default '',
  mobile_number text unique,
  global_role text not null default 'operator' check (global_role in ('super_admin', 'operator')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger user_profiles_set_updated_at
before update on public.user_profiles
for each row execute function private.set_updated_at();

-- Prevent non-super-admins from escalating global_role or re-activating themselves
create or replace function private.protect_user_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_is_super_admin boolean;
begin
  -- Allow postgres/service_role/migrations when auth.uid() is null
  if (select auth.uid()) is null then
    return new;
  end if;

  select exists (
    select 1
    from public.user_profiles p
    where p.id = (select auth.uid())
      and p.global_role = 'super_admin'
      and p.is_active = true
  ) into caller_is_super_admin;

  if not caller_is_super_admin then
    new.global_role := old.global_role;
    new.is_active := old.is_active;
  end if;

  return new;
end;
$$;

create trigger user_profiles_protect_role
before update on public.user_profiles
for each row execute function private.protect_user_profile_role();

-- Auto-create user_profiles row on new auth.users signup/creation
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

-- 3. Tenant operators (assigns operators to specific subdomains)
create table public.tenant_operators (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  role text not null default 'operator' check (role in ('operator', 'tenant_admin')),
  allowed_modules jsonb not null default '["events", "posts", "branding", "media"]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, tenant_id)
);

create index tenant_operators_user_id_idx on public.tenant_operators (user_id);
create index tenant_operators_tenant_id_idx on public.tenant_operators (tenant_id);

create trigger tenant_operators_set_updated_at
before update on public.tenant_operators
for each row execute function private.set_updated_at();

-- 4. Tenant site configurations (editable homepage sections, announcements, cards)
create table public.tenant_site_configs (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  welcome_title jsonb not null default '{}'::jsonb,
  welcome_message jsonb not null default '{}'::jsonb,
  announcement jsonb not null default '{}'::jsonb,
  summary_cards jsonb not null default '[]'::jsonb,
  sections jsonb not null default '[]'::jsonb,
  updated_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tenant_site_configs_updated_by_idx on public.tenant_site_configs (updated_by);

create trigger tenant_site_configs_set_updated_at
before update on public.tenant_site_configs
for each row execute function private.set_updated_at();

-- 5. Events (upcoming, completed, cancelled)
create table public.events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  title jsonb not null,
  description jsonb not null default '{}'::jsonb,
  location jsonb not null default '{}'::jsonb,
  status text not null default 'upcoming' check (status in ('upcoming', 'completed', 'cancelled')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  cover_image_url text,
  is_published boolean not null default true,
  is_featured boolean not null default false,
  created_by uuid references public.user_profiles(id) on delete set null,
  updated_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);

create index events_tenant_status_published_starts_idx
  on public.events (tenant_id, status, is_published, starts_at desc);
create index events_created_by_idx on public.events (created_by);
create index events_updated_by_idx on public.events (updated_by);

create trigger events_set_updated_at
before update on public.events
for each row execute function private.set_updated_at();

-- 6. Posts (recent event posts, announcements, news, schemes)
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  category text not null default 'event_recap' check (category in ('event_recap', 'notice', 'news', 'scheme')),
  title jsonb not null,
  body jsonb not null default '{}'::jsonb,
  cover_image_url text,
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  created_by uuid references public.user_profiles(id) on delete set null,
  updated_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index posts_tenant_published_at_idx
  on public.posts (tenant_id, is_published, published_at desc);
create index posts_event_id_idx on public.posts (event_id);
create index posts_created_by_idx on public.posts (created_by);
create index posts_updated_by_idx on public.posts (updated_by);

create trigger posts_set_updated_at
before update on public.posts
for each row execute function private.set_updated_at();

-- 7. Media assets (gallery / multiple images per event or post)
create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  entity_type text not null check (entity_type in ('event', 'post', 'gallery', 'branding')),
  entity_id uuid,
  storage_path text not null unique,
  public_url text not null,
  caption jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  uploaded_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index media_assets_tenant_entity_idx
  on public.media_assets (tenant_id, entity_type, entity_id, sort_order);
create index media_assets_uploaded_by_idx on public.media_assets (uploaded_by);

-- Security helper functions in private schema (not exposed as public RPCs)
create or replace function private.is_super_admin()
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
      and p.global_role = 'super_admin'
      and p.is_active = true
  );
$$;

create or replace function private.has_tenant_access(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and (
      private.is_super_admin()
      or exists (
        select 1
        from public.tenant_operators op
        join public.user_profiles p on p.id = op.user_id
        join public.tenants t on t.id = op.tenant_id
        where op.user_id = (select auth.uid())
          and op.tenant_id = target_tenant_id
          and op.is_active = true
          and p.is_active = true
          and t.is_active = true
      )
    );
$$;

create or replace function private.has_tenant_slug_access(target_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and (
      private.is_super_admin()
      or exists (
        select 1
        from public.tenant_operators op
        join public.user_profiles p on p.id = op.user_id
        join public.tenants t on t.id = op.tenant_id
        where op.user_id = (select auth.uid())
          and t.slug = target_slug
          and op.is_active = true
          and p.is_active = true
          and t.is_active = true
      )
    );
$$;

-- Restrict helper execution strictly to authenticated callers inside RLS
revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke all on function private.is_super_admin() from public, anon, authenticated;
revoke all on function private.has_tenant_access(uuid) from public, anon, authenticated;
revoke all on function private.has_tenant_slug_access(text) from public, anon, authenticated;
grant execute on function private.is_super_admin() to authenticated;
grant execute on function private.has_tenant_access(uuid) to authenticated;
grant execute on function private.has_tenant_slug_access(text) to authenticated;

-- Explicit grants for Data API roles (protected by RLS below)
grant usage on schema public to anon, authenticated;
grant select on public.tenants, public.tenant_site_configs, public.events, public.posts, public.media_assets to anon;
grant select, insert, update, delete on public.tenants, public.user_profiles, public.tenant_operators, public.tenant_site_configs, public.events, public.posts, public.media_assets to authenticated;

-- Enable RLS on every public table
alter table public.tenants enable row level security;
alter table public.user_profiles enable row level security;
alter table public.tenant_operators enable row level security;
alter table public.tenant_site_configs enable row level security;
alter table public.events enable row level security;
alter table public.posts enable row level security;
alter table public.media_assets enable row level security;

-- RLS: tenants
create policy "Public can read active tenants"
on public.tenants for select
to anon
using (is_active = true);

create policy "Authenticated can read active or assigned tenants"
on public.tenants for select
to authenticated
using (is_active = true or (select private.has_tenant_access(id)));

create policy "Super admins can insert tenants"
on public.tenants for insert
to authenticated
with check ((select private.is_super_admin()));

create policy "Super admins can update tenants"
on public.tenants for update
to authenticated
using ((select private.is_super_admin()))
with check ((select private.is_super_admin()));

create policy "Super admins can delete tenants"
on public.tenants for delete
to authenticated
using ((select private.is_super_admin()));

-- RLS: user_profiles
create policy "Users can read own profile or super admin reads all"
on public.user_profiles for select
to authenticated
using (id = (select auth.uid()) or (select private.is_super_admin()));

create policy "Users can update own profile or super admin updates all"
on public.user_profiles for update
to authenticated
using (id = (select auth.uid()) or (select private.is_super_admin()))
with check (id = (select auth.uid()) or (select private.is_super_admin()));

-- RLS: tenant_operators
create policy "Operators can read own assignments or super admin reads all"
on public.tenant_operators for select
to authenticated
using (user_id = (select auth.uid()) or (select private.is_super_admin()));

create policy "Super admins manage tenant operators insert"
on public.tenant_operators for insert
to authenticated
with check ((select private.is_super_admin()));

create policy "Super admins manage tenant operators update"
on public.tenant_operators for update
to authenticated
using ((select private.is_super_admin()))
with check ((select private.is_super_admin()));

create policy "Super admins manage tenant operators delete"
on public.tenant_operators for delete
to authenticated
using ((select private.is_super_admin()));

-- RLS: tenant_site_configs
create policy "Public can read active tenant configs"
on public.tenant_site_configs for select
to anon
using (
  exists (
    select 1 from public.tenants t
    where t.id = tenant_id and t.is_active = true
  )
);

create policy "Authenticated can read active or assigned tenant configs"
on public.tenant_site_configs for select
to authenticated
using (
  exists (
    select 1 from public.tenants t
    where t.id = tenant_id and t.is_active = true
  )
  or (select private.has_tenant_access(tenant_id))
);

create policy "Assigned operators can insert tenant configs"
on public.tenant_site_configs for insert
to authenticated
with check ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators can update tenant configs"
on public.tenant_site_configs for update
to authenticated
using ((select private.has_tenant_access(tenant_id)))
with check ((select private.has_tenant_access(tenant_id)));

create policy "Super admins can delete tenant configs"
on public.tenant_site_configs for delete
to authenticated
using ((select private.is_super_admin()));

-- RLS: events
create policy "Public can read published events"
on public.events for select
to anon
using (
  is_published = true
  and exists (
    select 1 from public.tenants t
    where t.id = tenant_id and t.is_active = true
  )
);

create policy "Authenticated can read published or assigned events"
on public.events for select
to authenticated
using (
  (
    is_published = true
    and exists (
      select 1 from public.tenants t
      where t.id = tenant_id and t.is_active = true
    )
  )
  or (select private.has_tenant_access(tenant_id))
);

create policy "Assigned operators can insert events"
on public.events for insert
to authenticated
with check ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators can update events"
on public.events for update
to authenticated
using ((select private.has_tenant_access(tenant_id)))
with check ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators can delete events"
on public.events for delete
to authenticated
using ((select private.has_tenant_access(tenant_id)));

-- RLS: posts
create policy "Public can read published posts"
on public.posts for select
to anon
using (
  is_published = true
  and exists (
    select 1 from public.tenants t
    where t.id = tenant_id and t.is_active = true
  )
);

create policy "Authenticated can read published or assigned posts"
on public.posts for select
to authenticated
using (
  (
    is_published = true
    and exists (
      select 1 from public.tenants t
      where t.id = tenant_id and t.is_active = true
    )
  )
  or (select private.has_tenant_access(tenant_id))
);

create policy "Assigned operators can insert posts"
on public.posts for insert
to authenticated
with check ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators can update posts"
on public.posts for update
to authenticated
using ((select private.has_tenant_access(tenant_id)))
with check ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators can delete posts"
on public.posts for delete
to authenticated
using ((select private.has_tenant_access(tenant_id)));

-- RLS: media_assets
create policy "Public can read active tenant media"
on public.media_assets for select
to anon
using (
  exists (
    select 1 from public.tenants t
    where t.id = tenant_id and t.is_active = true
  )
);

create policy "Authenticated can read active or assigned tenant media"
on public.media_assets for select
to authenticated
using (
  exists (
    select 1 from public.tenants t
    where t.id = tenant_id and t.is_active = true
  )
  or (select private.has_tenant_access(tenant_id))
);

create policy "Assigned operators can insert media"
on public.media_assets for insert
to authenticated
with check ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators can update media"
on public.media_assets for update
to authenticated
using ((select private.has_tenant_access(tenant_id)))
with check ((select private.has_tenant_access(tenant_id)));

create policy "Assigned operators can delete media"
on public.media_assets for delete
to authenticated
using ((select private.has_tenant_access(tenant_id)));;
