-- Multipack metadata (výpočet v aplikaci: computeMultipackFields).

alter table public.offers_raw
  add column if not exists is_multipack boolean;

alter table public.offers_raw
  add column if not exists multipack_count double precision;

alter table public.offers_raw
  add column if not exists multipack_item_qty double precision;

alter table public.offers_raw
  add column if not exists multipack_item_unit text;

alter table public.offers_raw
  add column if not exists multipack_total_base_qty double precision;

comment on column public.offers_raw.is_multipack is
  'true pokud pack_qty > 1.';

comment on column public.offers_raw.multipack_count is
  'Hodnota pack_qty u multipacku (jinak null).';

comment on column public.offers_raw.multipack_item_qty is
  'pack_unit_qty (jedna položka v multipacku).';

comment on column public.offers_raw.multipack_item_unit is
  'pack_unit v lower case.';

comment on column public.offers_raw.multipack_total_base_qty is
  'unit_base_qty × multipack_count v základní jednotce (g/ml/ks).';
