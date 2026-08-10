-- Podkategorie odvozené z názvu (viz computeSubcategory v aplikaci).

alter table public.offers_raw
  add column if not exists subcategory text;

comment on column public.offers_raw.subcategory is
  'První verze pravidel z normalized_name (Máslo, Kolové nápoje, …); jinak null.';
