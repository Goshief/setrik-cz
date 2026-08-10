-- Audit: kterou verzí pipeline řádek prošel (doplňuje aplikace při insertu).

alter table public.offers_raw
  add column if not exists pipeline_version text;

alter table public.offers_raw
  add column if not exists pipeline_note text;

comment on column public.offers_raw.pipeline_version is
  'Verze pipeline (např. v1).';

comment on column public.offers_raw.pipeline_note is
  'Označení fáze / milníku (např. phase_1_to_4_complete).';
