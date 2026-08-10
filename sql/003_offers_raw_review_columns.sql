-- Sloupce pro označení kvality po importu (řádek zůstává v offers_raw).
alter table public.offers_raw
  add column if not exists review_status text;

alter table public.offers_raw
  add column if not exists review_reason text;

comment on column public.offers_raw.review_status is
  'např. ok | review – doplněno import pipeline';

comment on column public.offers_raw.review_reason is
  'např. missing_packaging | missing_brand';
