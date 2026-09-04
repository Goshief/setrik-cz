-- Backfill the canonical product registry from the product identity already
-- present on offers_raw. This is intentionally additive: no offer rows are
-- modified and existing curated products are preserved on reruns.

with families as (
  select
    product_family_key,
    count(*) as offer_count,
    min(normalized_name_canonical) filter (
      where coalesce(btrim(normalized_name_canonical), '') <> ''
    ) as normalized_name,
    min(category_canonical) filter (
      where coalesce(btrim(category_canonical), '') <> ''
    ) as category,
    min(subcategory_canonical) filter (
      where coalesce(btrim(subcategory_canonical), '') <> ''
    ) as subcategory,
    min(comparable_group_key) filter (
      where coalesce(btrim(comparable_group_key), '') <> ''
    ) as comparable_group_key,
    min(unit_base_qty) filter (where unit_base_qty > 0) as quantity_value,
    min(unit_base) filter (
      where coalesce(btrim(unit_base), '') <> ''
    ) as quantity_unit,
    min(multipack_count) filter (where multipack_count > 0) as multipack_count,
    count(distinct nullif(btrim(brand_canonical), '')) as distinct_brands,
    min(brand_canonical) filter (
      where coalesce(btrim(brand_canonical), '') <> ''
    ) as only_brand,
    min(extracted_name) filter (
      where coalesce(btrim(extracted_name), '') <> ''
    ) as display_name
  from public.offers_raw
  where coalesce(btrim(product_family_key), '') <> ''
  group by product_family_key
),
candidates as (
  select
    product_family_key as product_key,
    coalesce(nullif(btrim(display_name), ''), normalized_name, product_family_key) as name,
    coalesce(nullif(btrim(normalized_name), ''), product_family_key) as normalized_name,
    case when distinct_brands = 1 then only_brand end as brand,
    category,
    subcategory,
    quantity_value,
    quantity_unit,
    case
      when multipack_count between 1 and 2147483647 then multipack_count::integer
      else null
    end as pack_count,
    product_family_key,
    comparable_group_key,
    jsonb_build_object(
      'backfill_source', 'offers_raw',
      'backfill_version', '20260904',
      'offer_count', offer_count,
      'brand_ambiguous', distinct_brands > 1,
      'distinct_brand_count', distinct_brands
    ) as metadata
  from families
)
insert into public.products (
  product_key,
  name,
  normalized_name,
  brand,
  category,
  subcategory,
  quantity_value,
  quantity_unit,
  pack_count,
  product_family_key,
  comparable_group_key,
  metadata
)
select
  product_key,
  name,
  normalized_name,
  brand,
  category,
  subcategory,
  quantity_value,
  quantity_unit,
  pack_count,
  product_family_key,
  comparable_group_key,
  metadata
from candidates
on conflict (product_key) do nothing;
