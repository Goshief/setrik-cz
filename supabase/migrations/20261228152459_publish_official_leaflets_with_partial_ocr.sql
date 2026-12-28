CREATE OR REPLACE FUNCTION public.get_active_leaflet_documents_with_covers()
 RETURNS TABLE(id uuid, retailer_id text, source_url text, valid_from date, valid_to date, created_at timestamp with time zone, page_count integer, filename text, has_stored_document boolean, cover_storage_path text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with eligible as (
    select
      d.*,
      coalesce(
        substring(lower(coalesce(d.storage_path, '')) from '__([a-f0-9]{16})[.]pdf$'),
        nullif(lower(trim(d.source_url)), ''),
        nullif(lower(trim(d.storage_path)), ''),
        d.id::text
      ) as doc_identity
    from public.leaflet_documents d
    where d.valid_from is not null
      and d.valid_to is not null
      and current_date between d.valid_from and d.valid_to
      and (
        coalesce(lower(trim(d.processing_status)), '') not in (
          'failed','error','rejected','cancelled','canceled','draft','archived'
        )
        -- The original published PDF is independent of OCR success.
        -- Only known catalog editions with partial page evidence qualify.
        or (
  d.processing_status = 'failed'
  and d.processing_error ~ '^Strany bez doložených cenových kotev: [0-9]+(, [0-9]+)*$'
  and d.storage_bucket = 'leaflet-intake'
  and d.retailer_id in ('albert','billa','kaufland','teta')
  and d.internal_leaflet_key = 'catalog:' || d.retailer_id || ':' || substring(d.storage_path from 'remote-catalog-([a-f0-9]{24})[.]pdf$')
  and d.storage_path ~ ('^' || d.retailer_id || '/remote-catalog-[a-f0-9]{24}[.]pdf$')
  and d.page_count > 0 and d.processed_pages > 0 and d.processed_pages < d.page_count
  and nullif(trim(d.cover_storage_path), '') is not null
  and (
    (d.retailer_id in ('albert','billa') and d.source_url ~ '^https://view[.]publitas[.]com/[0-9]+/[0-9]+/pdfs/[0-9a-f-]{36}[.]pdf$')
    or (d.retailer_id = 'kaufland' and d.source_url ~ '^https://assets[.]leaflets[.]schwarz/leaflets/pdfs/[0-9a-f-]{36}/[A-Za-z0-9_-]+[.]pdf$')
    or (d.retailer_id = 'teta' and d.source_url ~ '^https://liveecpaperdmp[.]blob[.]core[.]windows[.]net/cms/Catalogs/[0-9]+/[0-9]+/[A-Za-z0-9]+/[A-Za-z0-9_-]+[.]pdf$')
  )
)
      )
      and nullif(trim(d.storage_bucket), '') is not null
      and nullif(trim(d.storage_path), '') is not null
      and lower(coalesce(d.storage_path, '')) like '%.pdf'
  ), ranked as (
    select
      e.*,
      row_number() over (
        partition by lower(trim(e.retailer_id)), e.doc_identity
        order by (e.cover_storage_path is not null) desc, e.created_at desc, e.id desc
      ) as duplicate_rank
    from eligible e
  )
  select
    r.id,
    r.retailer_id,
    r.source_url,
    r.valid_from,
    r.valid_to,
    r.created_at,
    r.page_count,
    r.filename,
    true as has_stored_document,
    r.cover_storage_path
  from ranked r
  where r.duplicate_rank = 1
  order by r.created_at desc, r.retailer_id, r.valid_from desc;
$function$

