-- Základní jednotky po normalizaci (kg→g, l→ml, …).
alter table public.offers_raw
  add column if not exists unit_base text;

alter table public.offers_raw
  add column if not exists unit_base_qty double precision;

comment on column public.offers_raw.unit_base is
  'g | ml | ks | null – doplněno import pipeline z pack_unit';

comment on column public.offers_raw.unit_base_qty is
  'Množství v unit_base (např. gramy u původního kg)';
