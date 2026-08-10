-- Typ promo nabídky (viz computePromoType v aplikaci).

alter table public.offers_raw
  add column if not exists promo_type text;

comment on column public.offers_raw.promo_type is
  'loyalty_card | sale_price | standard_offer';
