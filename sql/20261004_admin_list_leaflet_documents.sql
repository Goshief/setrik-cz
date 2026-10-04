-- Admin-only listing for the Next.js leaflet desk.
-- Direct GET /rest/v1/leaflet_documents is shed in the app client, so the
-- administration reads through this security-definer RPC instead.

create or replace function public.admin_list_leaflet_documents()
returns table (
  id uuid,
  retailer_id text,
  filename text,
  source_url text,
  valid_from date,
  valid_to date,
  page_count integer,
  created_at timestamptz,
  has_cover boolean,
  has_pdf_file boolean,
  processing_status text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    d.id,
    d.retailer_id,
    d.filename,
    d.source_url,
    d.valid_from,
    d.valid_to,
    d.page_count,
    d.created_at,
    nullif(trim(d.cover_storage_path), '') is not null,
    nullif(trim(d.storage_path), '') is not null,
    d.processing_status
  from public.leaflet_documents d
  order by d.created_at desc
  limit 200;
$$;

create or replace function public.admin_get_leaflet_document(target uuid)
returns table (
  id uuid,
  retailer_id text,
  filename text,
  source_url text,
  valid_from date,
  valid_to date,
  storage_bucket text,
  storage_path text,
  cover_storage_path text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    d.id,
    d.retailer_id,
    d.filename,
    d.source_url,
    d.valid_from,
    d.valid_to,
    d.storage_bucket,
    d.storage_path,
    d.cover_storage_path
  from public.leaflet_documents d
  where d.id = target;
$$;

revoke all on function public.admin_list_leaflet_documents() from public;
revoke all on function public.admin_get_leaflet_document(uuid) from public;
grant execute on function public.admin_list_leaflet_documents() to service_role;
grant execute on function public.admin_get_leaflet_document(uuid) to service_role;
