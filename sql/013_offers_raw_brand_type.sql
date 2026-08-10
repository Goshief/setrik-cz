-- Vlastní značka obchodu vs. výrobce (viz computeBrandType v aplikaci).

alter table public.offers_raw
  add column if not exists brand_type text;

comment on column public.offers_raw.brand_type is
  'private_label | manufacturer | null (bez brandu).';
