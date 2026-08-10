-- Srovnávací cena (za 100 g / 1 l / 1 ks).
alter table public.offers_raw
  add column if not exists unit_price_value double precision;

alter table public.offers_raw
  add column if not exists unit_price_unit text;

comment on column public.offers_raw.unit_price_value is
  'Zaokrouhleno na 2 des. místa; null pokud nelze dopočítat';

comment on column public.offers_raw.unit_price_unit is
  '100 g | 1 l | 1 ks';
