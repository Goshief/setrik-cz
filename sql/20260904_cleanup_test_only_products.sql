-- Remove canonical rows introduced by the initial offers_raw backfill when the
-- only source was an e2e/test retailer. Curated products and products referenced
-- by real store_products are protected.

delete from public.products p
where p.metadata->>'backfill_source' = 'offers_raw'
  and p.metadata->>'backfill_version' = '20260904'
  and not exists (
    select 1
    from public.offers_raw o
    where o.product_family_key = p.product_key
      and o.store_id in ('albert','billa','globus','kaufland','lidl','penny','tesco')
  )
  and not exists (
    select 1
    from public.store_products sp
    where sp.product_id = p.id
  );
