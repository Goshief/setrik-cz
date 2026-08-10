-- Po backfillu (npm run backfill:offers-raw) můžeš ověřit počty v SQL Editoru.

select count(*) as total from public.offers_raw;

select
  count(*) filter (where normalized_name is null) as normalized_name_null,
  count(*) filter (where unit_base is null) as unit_base_null,
  count(*) filter (where unit_base_qty is null) as unit_base_qty_null,
  count(*) filter (where unit_price_value is null) as unit_price_value_null,
  count(*) filter (where unit_price_unit is null) as unit_price_unit_null,
  count(*) filter (where review_status is null) as review_status_null,
  count(*) filter (where review_reason is null) as review_reason_null,
  count(*) filter (where subcategory is null) as subcategory_null,
  count(*) filter (where brand_type is null) as brand_type_null,
  count(*) filter (where promo_type is null) as promo_type_null,
  count(*) filter (where duplicate_candidate_key is null) as duplicate_candidate_key_null,
  count(*) filter (where comparable_group_key is null) as comparable_group_key_null,
  count(*) filter (where product_family_key is null) as product_family_key_null,
  count(*) filter (where pipeline_version is null) as pipeline_version_null,
  count(*) filter (where pipeline_note is null) as pipeline_note_null,
  count(*) filter (where is_multipack is null) as is_multipack_null,
  count(*) filter (where multipack_count is null) as multipack_count_null,
  count(*) filter (where multipack_item_qty is null) as multipack_item_qty_null,
  count(*) filter (where multipack_item_unit is null) as multipack_item_unit_null,
  count(*) filter (where multipack_total_base_qty is null) as multipack_total_base_qty_null
from public.offers_raw;
