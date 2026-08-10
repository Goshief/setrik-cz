-- Kanonická vrstva pro skládání klíčů (duplicate / comparable / product_family).

alter table public.offers_raw
  add column if not exists normalized_name_canonical text;

alter table public.offers_raw
  add column if not exists brand_canonical text;

alter table public.offers_raw
  add column if not exists category_canonical text;

alter table public.offers_raw
  add column if not exists subcategory_canonical text;

comment on column public.offers_raw.normalized_name_canonical is
  'Kanonický tvar normalized_name (trim, mezery).';

comment on column public.offers_raw.brand_canonical is
  'Kanonický tvar značky (lower, trim).';

comment on column public.offers_raw.category_canonical is
  'Kanonický tvar kategorie (lower, trim).';

comment on column public.offers_raw.subcategory_canonical is
  'Kanonický tvar subcategory (lower, trim).';
