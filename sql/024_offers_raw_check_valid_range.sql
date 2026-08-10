-- Platnost: valid_to nesmí být před valid_from (když jsou oba vyplněné).
-- Spusť v Supabase. Pokud constraint už existuje, přejmenuj nebo vynech.

alter table public.offers_raw
  drop constraint if exists offers_raw_valid_range_chk;

alter table public.offers_raw
  add constraint offers_raw_valid_range_chk
  check (
    valid_from is null
    or valid_to is null
    or valid_to::date >= valid_from::date
  );

comment on constraint offers_raw_valid_range_chk on public.offers_raw is
  'Importer už špatný rozsah posílá do karantény; toto je pojistka v DB.';
