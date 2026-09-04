-- Expose currently valid leaflet documents without granting anon/authenticated
-- direct access to leaflet_documents or offers_raw. The function returns only
-- the public document fields needed for /letaky and the homepage rail.

create or replace function public.get_active_leaflet_documents()
returns table (
  id uuid,
  retailer_id text,
  source_url text,
  internal_leaflet_key text,
  valid_from date,
  valid_to date,
  created_at timestamptz,
  storage_bucket text,
  storage_path text,
  page_count integer,
  filename text,
  processing_status text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    d.id,
    d.retailer_id::text,
    d.source_url,
    d.internal_leaflet_key,
    d.valid_from::date,
    d.valid_to::date,
    d.created_at,
    d.storage_bucket,
    d.storage_path,
    d.page_count,
    d.filename,
    d.processing_status
  from public.leaflet_documents d
  where d.valid_from is not null
    and d.valid_to is not null
    and current_date between d.valid_from::date and d.valid_to::date
$$;

revoke all on function public.get_active_leaflet_documents() from public;
grant execute on function public.get_active_leaflet_documents() to anon, authenticated;

create or replace function public.get_active_leaflet_document(p_id uuid)
returns table (
  id uuid,
  retailer_id text,
  source_url text,
  internal_leaflet_key text,
  valid_from date,
  valid_to date,
  created_at timestamptz,
  storage_bucket text,
  storage_path text,
  page_count integer,
  filename text,
  processing_status text
)
language sql
stable
security definer
set search_path = public
as $$
  select *
  from public.get_active_leaflet_documents() d
  where d.id = p_id
$$;

revoke all on function public.get_active_leaflet_document(uuid) from public;
grant execute on function public.get_active_leaflet_document(uuid) to anon, authenticated;

-- Optional product actions extracted from this leaflet. Empty is valid; the
-- public offer shape stays offers_visible so raw tables stay private.
create or replace function public.get_active_offers_for_leaflet(p_leaflet_id uuid)
returns setof public.offers_visible
language sql
stable
security definer
set search_path = public
as $$
  select v
  from public.offers_visible v
  where v.source_type = 'leaflet'
    and exists (
      select 1
      from public.offers_raw o
      join public.leaflet_documents d on d.id = o.leaflet_id
      where o.id = v.id
        and d.id = p_leaflet_id
        and d.retailer_id = v.store_id
        and d.valid_from is not null
        and d.valid_to is not null
        and current_date between d.valid_from and d.valid_to
        and current_date between v.valid_from and v.valid_to
    )
$$;

revoke all on function public.get_active_offers_for_leaflet(uuid) from public;
grant execute on function public.get_active_offers_for_leaflet(uuid) to anon, authenticated;
