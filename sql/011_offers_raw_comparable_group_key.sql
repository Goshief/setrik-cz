-- Skupina pro srovnání: normalized_name_canonical|unit_base (bez brand, ceny, importu, multipacku).
-- Hodnotu plní aplikace při importu (stejná logika jako computeComparableGroupKey).

alter table public.offers_raw
  add column if not exists comparable_group_key text;

comment on column public.offers_raw.comparable_group_key is
  'Skupina pro srovnání: normalized_name_canonical|unit_base; null pokud chybí kánon názvu.';

create index if not exists idx_offers_raw_comparable_group_key
  on public.offers_raw (comparable_group_key)
  where comparable_group_key is not null;

-- Pokud máš view public.offers_visible jako výčet sloupců (ne SELECT * z offers_raw),
-- přidej do něj sloupec comparable_group_key z offers_raw, a pak ho můžeš vrátit
-- do OFFERS_VISIBLE_SELECT v src/app/page.tsx.
