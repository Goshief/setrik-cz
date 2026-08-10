-- Spusť v Supabase SQL Editoru PO backfillu (npm run backfill:offers-raw).
-- Vrací počty řádků s neprázdnou hodnotou (IS NOT NULL) pro klíčová pole.

select
  count(*)::bigint as total_rows,
  count(*) filter (where normalized_name is not null)::bigint as normalized_name_filled,
  count(*) filter (where unit_base is not null)::bigint as unit_base_filled,
  count(*) filter (where subcategory is not null)::bigint as subcategory_filled,
  count(*) filter (where brand_type is not null)::bigint as brand_type_filled,
  count(*) filter (where promo_type is not null)::bigint as promo_type_filled,
  count(*) filter (where pipeline_version is not null)::bigint as pipeline_version_filled
from public.offers_raw;

-- NULL = počet řádků bez hodnoty: total_rows - *_filled
