-- Aktualizace komentářů ke klíčům po zavedení canonical vrstvy (spusť jednou v existující DB).

comment on column public.offers_raw.duplicate_candidate_key is
  'normalized_name_canonical|brand_canonical|unit_base|promo_type; null pokud chybí kánon názvu';

comment on column public.offers_raw.comparable_group_key is
  'normalized_name_canonical|unit_base; null pokud chybí kánon názvu';

comment on column public.offers_raw.product_family_key is
  'brand_canonical|normalized_name_canonical; null pokud chybí kánon názvu';
