-- Admin: přehled duplicit podle duplicate_candidate_key + obchod.
-- Sloupce musí sedět s frontendem /admin/duplicate-report

create or replace view public.offers_duplicate_report as
select
  duplicate_candidate_key,
  store_id,
  count(*)::bigint as cnt,
  min(valid_from) as first_valid_from,
  max(valid_to) as last_valid_to
from public.offers_raw
where duplicate_candidate_key is not null
group by duplicate_candidate_key, store_id
having count(*) > 1;

comment on view public.offers_duplicate_report is
  'Duplicity: stejný duplicate_candidate_key v rámci store_id, více než 1 řádek.';
