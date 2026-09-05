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
    select d.*,
      row_number() over (
        partition by d.retailer_id, d.valid_from::date, d.valid_to::date,
          coalesce(nullif(d.internal_leaflet_key, ''), nullif(d.source_url, ''), nullif(d.storage_path, ''), d.id::text)
        order by d.created_at desc nulls last, d.id desc
      ) as rn
    from public.leaflet_documents d
    where d.valid_from is not null
      and d.valid_to is not null
      and current_date between d.valid_from::date and d.valid_to::date
      and coalesce(lower(d.processing_status), '') not in ('failed','error','rejected','cancelled','canceled')
  )
  select r.id, r.retailer_id::text, r.source_url, r.valid_from::date, r.valid_to::date,
    r.created_at, r.page_count, r.filename,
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
  select d.* from public.get_active_leaflet_documents() d where d.id = p_id;
$$;

revoke all on function public.get_active_leaflet_documents() from public;
revoke all on function public.get_active_leaflet_document(uuid) from public;
grant execute on function public.get_active_leaflet_documents() to anon, authenticated;
grant execute on function public.get_active_leaflet_document(uuid) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
