BEGIN READ ONLY;
WITH candidates AS (
 SELECT o.id, n.quantity_value, n.quantity_unit, o.pack_qty, o.pack_unit,
 CASE WHEN n.quantity_value > 0 AND coalesce(n.quantity_unit,'') <> '' THEN 'normalized'
 WHEN o.pack_qty > 1 AND lower(o.pack_unit) IN ('g','kg','ml','l','ks') THEN 'raw_pack_review'
 WHEN o.pack_qty = 1 THEN 'unit_or_placeholder_review'
 ELSE 'missing_review' END AS quantity_status
 FROM public.offers_raw o JOIN public.offer_normalization_profiles n ON n.offers_raw_id=o.id
) SELECT quantity_status,count(*) FROM candidates GROUP BY 1 ORDER BY 1;
ROLLBACK;
