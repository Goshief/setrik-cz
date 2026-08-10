-- Normalizovaný název (doplněno import pipeline z extracted_name).
alter table public.offers_raw
  add column if not exists normalized_name text;

comment on column public.offers_raw.normalized_name is
  'lower, bez diakritiky, sjednocené mezery, bez pomlček a teček';
