with candidates as (select o.id, n.product_key, count(p.id) as matches from public.offers_raw o left join public.offer_normalization_profiles n on n.offers_raw_id=o.id left join public.products p on p.is_active and p.product_key=n.product_key and nullif(n.product_key,'') is not null group by o.id,n.product_key) select count(*) total,count(*) filter(where matches=1) exact_key_candidates,count(*) filter(where matches>1) ambiguous,count(*) filter(where matches=0) unmatched,count(distinct product_key) filter(where matches=0) unmatched_distinct_keys,count(*) filter(where product_key is null or product_key='') missing_key from candidates;

-- Exact keys are candidates only; inspect brand, variant and package before acceptance.
SELECT o.id, o.extracted_name, n.product_key, n.brand_key, n.quantity_value, n.quantity_unit,
       p.id AS candidate_product_id, p.name AS candidate_name, p.brand, p.variant,
       p.quantity_value AS candidate_quantity, p.quantity_unit AS candidate_unit
FROM public.offers_raw o
JOIN public.offer_normalization_profiles n ON n.offers_raw_id=o.id
JOIN public.products p ON p.product_key=n.product_key AND p.is_active
WHERE nullif(n.product_key,'') IS NOT NULL
ORDER BY o.id;
