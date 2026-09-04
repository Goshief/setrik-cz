-- Canonicalize offers_raw.source_type as the commercial/public offer channel.
-- Preserve the historical import/provenance value in ingestion_source_type.
--
-- Canonical source_type values:
--   leaflet  - genuine leaflet/flyer promotion
--   regular  - ordinary/current in-store price
--   eshop    - online/e-shop price
--   test     - synthetic/E2E/test data
--   unknown  - provenance does not prove a commercial source yet

alter table public.offers_raw
  add column if not exists ingestion_source_type text;

comment on column public.offers_raw.ingestion_source_type is
  'Original ingestion/provenance source value before canonical commercial source classification.';

comment on column public.offers_raw.source_type is
  'Canonical commercial source type: leaflet, regular, eshop, test, or unknown.';

-- Preserve the pre-migration provenance before rewriting source_type.
update public.offers_raw
set ingestion_source_type = source_type
where coalesce(btrim(ingestion_source_type), '') = '';

-- Existing production data is classified conservatively. Test/E2E markers win
-- over a nominal leaflet source so they can never leak into the leaflet-only
-- public surface.
update public.offers_raw
set source_type = case
  when store_id ~* '^(?:test-store(?:[-_]|$)|e2e(?:[-_]|$))'
    or coalesce(source_url, '') ilike '%e2e.test%'
    or coalesce(source_url, '') ilike '%manual-seed%'
    or coalesce(source_url, '') = 'homepage-seed-sql'
    or coalesce(notes, '') ilike '%setrik_internal_test%'
    or coalesce(notes, '') ilike '%e2e-dashboard-integrity%'
    or lower(btrim(coalesce(ingestion_source_type, source_type))) in ('test', 'test_seed')
    then 'test'
  when lower(btrim(coalesce(ingestion_source_type, source_type))) in ('leaflet', 'flyer')
    then 'leaflet'
  when lower(btrim(coalesce(ingestion_source_type, source_type))) in ('regular', 'current', 'catalog', 'catalogue', 'in_store')
    then 'regular'
  when lower(btrim(coalesce(ingestion_source_type, source_type))) in ('eshop', 'e_shop', 'e-shop', 'online')
    then 'eshop'
  else 'unknown'
end;

create or replace function public.normalize_offer_source_type()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  raw_source text;
begin
  raw_source := lower(btrim(coalesce(new.source_type, '')));

  if coalesce(btrim(new.ingestion_source_type), '') = '' then
    new.ingestion_source_type := nullif(btrim(new.source_type), '');
  end if;

  if coalesce(new.store_id, '') ~* '^(?:test-store(?:[-_]|$)|e2e(?:[-_]|$))'
    or coalesce(new.source_url, '') ilike '%e2e.test%'
    or coalesce(new.source_url, '') ilike '%manual-seed%'
    or coalesce(new.source_url, '') = 'homepage-seed-sql'
    or coalesce(new.notes, '') ilike '%setrik_internal_test%'
    or coalesce(new.notes, '') ilike '%e2e-dashboard-integrity%'
    or raw_source in ('test', 'test_seed')
  then
    new.source_type := 'test';
  elsif raw_source in ('leaflet', 'flyer') then
    new.source_type := 'leaflet';
  elsif raw_source in ('regular', 'current', 'catalog', 'catalogue', 'in_store') then
    new.source_type := 'regular';
  elsif raw_source in ('eshop', 'e_shop', 'e-shop', 'online') then
    new.source_type := 'eshop';
  elsif raw_source in ('unknown', '') then
    new.source_type := 'unknown';
  else
    -- Values such as manual/OCR describe ingestion provenance, not a proven
    -- commercial channel. Keep them in ingestion_source_type and publish the
    -- commercial classification only after it is known.
    new.source_type := 'unknown';
  end if;

  return new;
end;
$$;

drop trigger if exists offers_raw_normalize_source_type on public.offers_raw;
create trigger offers_raw_normalize_source_type
before insert or update of source_type, ingestion_source_type, source_url, store_id, notes
on public.offers_raw
for each row
execute function public.normalize_offer_source_type();

alter table public.offers_raw
  drop constraint if exists offers_raw_source_type_canonical_check;

alter table public.offers_raw
  add constraint offers_raw_source_type_canonical_check
  check (source_type = any (array['leaflet'::text, 'regular'::text, 'eshop'::text, 'test'::text, 'unknown'::text]));

create index if not exists idx_offers_raw_source_type
  on public.offers_raw (source_type);
