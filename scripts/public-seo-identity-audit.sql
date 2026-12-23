-- Read-only readiness audit; no publication or automatic matching.
SELECT count(*) AS products, count(*) FILTER (WHERE is_active) AS active_products,
       count(DISTINCT product_key) AS distinct_keys,
       count(*) FILTER (WHERE product_family_key IS NULL OR trim(product_family_key) = '') AS missing_family
FROM public.products;

SELECT count(*) AS offers,
       count(p.id) AS linked_active_products,
       count(*) FILTER (WHERE p.id IS NULL) AS unresolved
FROM public.offers_raw o
LEFT JOIN public.store_products s ON s.id = o.store_product_id AND s.is_active
LEFT JOIN public.products p ON p.id = s.product_id AND p.is_active;

SELECT p.id, p.product_key, p.name, p.brand, p.quantity_value, p.quantity_unit,
       p.variant, p.product_family_key, p.category,
       count(o.id) AS linked_offers
FROM public.products p
LEFT JOIN public.store_products s ON s.product_id = p.id AND s.is_active
LEFT JOIN public.offers_raw o ON o.store_product_id = s.id
WHERE p.is_active
GROUP BY p.id
ORDER BY linked_offers DESC, p.id;
