-- Admin: duplicity stejného duplicate_candidate_key v rámci store_id,
-- kde se řádky objevily ve více než jednom importu (import_id).

create or replace view public.offers_duplicate_between_imports as
select
  duplicate_candidate_key,
  store_id,
  count(*)::bigint as cnt,
  count(distinct import_id)::bigint as import_count,
  min(valid_from) as first_valid_from,
  max(valid_to) as last_valid_to
from public.offers_raw
where duplicate_candidate_key is not null
  and import_id is not null
group by duplicate_candidate_key, store_id
having count(distinct import_id) > 1;

comment on view public.offers_duplicate_between_imports is
  'Duplicity napříč importy: stejný klíč+obchod v >1 různém import_id.';
