-- Read-only inventory: never discard expired offers or treat normalization keys as confirmed identities.
BEGIN READ ONLY;
SELECT o.id AS offer_id, o.store_id, o.extracted_name,
       o.valid_from, o.valid_to, n.product_key, n.name_key,
       n.brand_key, n.category_key, n.quantity_value, n.quantity_unit,
       n.pack_count, n.unit_quantity, n.unit_quantity_unit,
       sp.product_id AS linked_product_id,
       CASE WHEN o.valid_to < (now() AT TIME ZONE 'Europe/Prague')::date THEN 'expired'
            WHEN o.valid_from > (now() AT TIME ZONE 'Europe/Prague')::date THEN 'future'
            ELSE 'current' END AS validity,
       CASE WHEN sp.is_active AND p.is_active THEN 'existing'
            ELSE 'review' END AS identity_status
FROM public.offers_raw o
LEFT JOIN public.offer_normalization_profiles n ON n.offers_raw_id = o.id
LEFT JOIN public.store_products sp ON sp.id = o.store_product_id
LEFT JOIN public.products p ON p.id = sp.product_id
ORDER BY n.product_key, o.valid_from, o.id;
ROLLBACK;
