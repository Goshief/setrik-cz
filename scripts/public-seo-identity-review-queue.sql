BEGIN READ ONLY;
WITH candidates AS (
 SELECT n.product_key, count(*) AS offer_count,
 count(*) FILTER (WHERE o.valid_to < (now() AT TIME ZONE 'Europe/Prague')::date) AS expired_count,
 count(*) FILTER (WHERE o.valid_from <= (now() AT TIME ZONE 'Europe/Prague')::date AND o.valid_to >= (now() AT TIME ZONE 'Europe/Prague')::date) AS current_count,
 array_agg(DISTINCT o.extracted_name) AS names,
 array_agg(DISTINCT o.store_id) AS stores,
 array_agg(o.id ORDER BY o.id) AS offer_ids,
 bool_and(coalesce(n.name_key,'') <> '' AND coalesce(n.category_key,'') <> '' AND coalesce(n.quantity_value > 0,false) AND coalesce(n.quantity_unit,'') <> '') AS complete_basic_fields
 FROM public.offers_raw o JOIN public.offer_normalization_profiles n ON n.offers_raw_id=o.id
 WHERE coalesce(n.product_key,'') <> ''
 GROUP BY n.product_key
), existing AS (
 SELECT product_key, count(*) AS matches FROM public.products WHERE is_active GROUP BY product_key
)
SELECT c.*, coalesce(e.matches,0) AS existing_matches,
 CASE WHEN e.matches=1 THEN 'verify_existing'
 WHEN e.matches>1 THEN 'ambiguous'
 WHEN c.complete_basic_fields THEN 'review_new_candidate'
 ELSE 'enrich_identity' END AS next_action
FROM candidates c LEFT JOIN existing e USING(product_key)
ORDER BY (current_count>0) DESC, complete_basic_fields DESC, offer_count DESC, product_key;
ROLLBACK;
