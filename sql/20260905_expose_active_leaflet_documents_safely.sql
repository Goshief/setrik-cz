-- Public leaflet read layer for homepage/catalog/detail.
-- Exposes only fields needed by public UI; storage bucket/path and internal keys stay private.

begin;

create or replace function public.get_active_leaflet_documents()
returns table (
  id uuid,
  retailer_id text,
  source_url text,
  valid_from date,
  valid_to date,
  created_at timestamptz,
  page_count integer,
  filename text,
  has_stored_document boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with ranked as (
    select
      d.*,
      row_number() over (
        partition by
          d.retailer_id,
          d.valid_from::date,
          d.valid_to::date,
          coalesce(nullif(d.internal_leaflet_key, ''), nullif(d.source_url, ''), nullif(d.storage_path, ''), d.id::text)
        order by d.created_at desc nulls last, d.id desc
      ) as rn
    from public.leaflet_documents d
    where d.valid_from is not null
      and d.valid_to is not null
      and current_date between d.valid_from::date and d.valid_to::date
      and coalesce(lower(d.processing_status), '') not in ('failed', 'error', 'rejected', 'cancelled', 'canceled')
  )
  select
    r.id,
    r.retailer_id::text,
    r.source_url,
    r.valid_from::date,
    r.valid_to::date,
    r.created_at,
    r.page_count,
    r.filename,
    (nullif(r.storage_bucket, '') is not null and nullif(r.storage_path, '') is not null) as has_stored_document
  from ranked r
  where r.rn = 1
  order by r.created_at desc nulls last, r.valid_from desc, r.retailer_id, r.id;
$$;

create or replace function public.get_active_leaflet_document(p_id uuid)
returns table (
  id uuid,
  retailer_id text,
  source_url text,
  valid_from date,
  valid_to date,
  created_at timestamptz,
  page_count integer,
  filename text,
  has_stored_document boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select d.*
  from public.get_active_leaflet_documents() d
  where d.id = p_id;
$$;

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
        and current_date between d.valid_from::date and d.valid_to::date
        and current_date between v.valid_from and v.valid_to
    );
$$;

revoke all on function public.get_active_leaflet_documents() from public;
revoke all on function public.get_active_leaflet_document(uuid) from public;
revoke all on function public.get_active_offers_for_leaflet(uuid) from public;

grant execute on function public.get_active_leaflet_documents() to anon, authenticated;
grant execute on function public.get_active_leaflet_document(uuid) to anon, authenticated;
grant execute on function public.get_active_offers_for_leaflet(uuid) to anon, authenticated;

comment on function public.get_active_leaflet_documents() is
  'Public deduplicated catalog of currently valid leaflet documents without storage internals.';
comment on function public.get_active_leaflet_document(uuid) is
  'Public single currently valid leaflet document by id without storage internals.';
comment on function public.get_active_offers_for_leaflet(uuid) is
  'Public offers_visible rows linked to one currently valid leaflet document.';

notify pgrst, 'reload schema';

commit;
