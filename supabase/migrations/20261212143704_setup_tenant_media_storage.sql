-- Create public media bucket for village images (5 MB limit, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tenant-media',
  'tenant-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Public read access for tenant-media objects
create policy "Public can read tenant-media"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'tenant-media');

-- Operators can upload only inside their assigned tenant slug folder: <slug>/...
create policy "Operators can upload to assigned tenant folder"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'tenant-media'
  and (select private.has_tenant_slug_access((storage.foldername(name))[1]))
);

-- Operators can update/upsert only inside their assigned tenant slug folder
create policy "Operators can update assigned tenant media"
on storage.objects for update
to authenticated
using (
  bucket_id = 'tenant-media'
  and (select private.has_tenant_slug_access((storage.foldername(name))[1]))
)
with check (
  bucket_id = 'tenant-media'
  and (select private.has_tenant_slug_access((storage.foldername(name))[1]))
);

-- Operators can delete only inside their assigned tenant slug folder
create policy "Operators can delete assigned tenant media"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'tenant-media'
  and (select private.has_tenant_slug_access((storage.foldername(name))[1]))
);;
