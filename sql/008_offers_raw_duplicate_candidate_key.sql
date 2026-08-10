-- Pomocný klíč pro budoucí detekci duplicit (import pipeline).
alter table public.offers_raw
  add column if not exists duplicate_candidate_key text;

comment on column public.offers_raw.duplicate_candidate_key is
  'normalized_name_canonical|brand_canonical|unit_base|promo_type; null pokud chybí kánon názvu';

create index if not exists idx_offers_raw_duplicate_candidate_key
  on public.offers_raw (duplicate_candidate_key)
  where duplicate_candidate_key is not null;
