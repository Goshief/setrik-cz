-- Rodina produktu z kanonických polí (viz computeProductFamilyKey).

alter table public.offers_raw
  add column if not exists product_family_key text;

comment on column public.offers_raw.product_family_key is
  'brand_canonical|normalized_name_canonical; null pokud chybí kánon názvu.';

create index if not exists idx_offers_raw_product_family_key
  on public.offers_raw (product_family_key)
  where product_family_key is not null;
