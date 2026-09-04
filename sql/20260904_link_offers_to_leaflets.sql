-- Link published leaflet offers to the exact leaflet document that produced them.
-- The public offer validity is clamped to the leaflet validity so an OCR/item date
-- cannot keep an expired leaflet action live on /akce.

alter table public.offers_raw
  add column if not exists leaflet_id uuid;

create index if not exists offers_raw_leaflet_id_idx
  on public.offers_raw (leaflet_id)
  where leaflet_id is not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'offers_raw_leaflet_id_fkey'
      and conrelid = 'public.offers_raw'::regclass
  ) then
    alter table public.offers_raw
      add constraint offers_raw_leaflet_id_fkey
      foreign key (leaflet_id)
      references public.leaflet_documents(id)
      on delete set null;
  end if;
end
$$;

-- First use the strongest existing lineage: an approved extraction candidate already
-- records both its leaflet and the offer created from it.
update public.offers_raw o
set leaflet_id = c.leaflet_id
from public.leaflet_item_candidates c
where c.approved_offer_id = o.id
  and c.leaflet_id is not null
  and o.leaflet_id is distinct from c.leaflet_id;

-- Backfill any remaining leaflet offers only where one import maps unambiguously to
-- one leaflet document for the same retailer.
with unique_import_leaflets as (
  select d.import_id, min(d.id::text)::uuid as leaflet_id
  from public.leaflet_documents d
  where d.import_id is not null
  group by d.import_id
  having count(*) = 1
)
update public.offers_raw o
set leaflet_id = u.leaflet_id
from unique_import_leaflets u
join public.leaflet_documents d on d.id = u.leaflet_id
where o.source_type = 'leaflet'
  and o.leaflet_id is null
  and o.import_id = u.import_id
  and o.store_id = d.retailer_id;

create or replace function public.set_leaflet_offer_lineage_and_validity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  doc public.leaflet_documents%rowtype;
  resolved_leaflet_id uuid;
begin
  if new.source_type <> 'leaflet' then
    -- Non-leaflet channels must never inherit a leaflet document accidentally.
    new.leaflet_id := null;
    return new;
  end if;

  resolved_leaflet_id := new.leaflet_id;

  if resolved_leaflet_id is null and new.import_id is not null then
    select min(d.id::text)::uuid
      into resolved_leaflet_id
    from public.leaflet_documents d
    where d.import_id = new.import_id
      and d.retailer_id = new.store_id
    having count(*) = 1;
  end if;

  if resolved_leaflet_id is null then
    -- Keep the row for review/import diagnostics, but it is not eligible for the
    -- strict leaflet catalog until its source document is known.
    new.leaflet_id := null;
    return new;
  end if;

  select * into doc
  from public.leaflet_documents d
  where d.id = resolved_leaflet_id;

  if not found then
    raise exception 'Unknown leaflet_id %', resolved_leaflet_id;
  end if;

  if doc.retailer_id is distinct from new.store_id then
    raise exception 'Leaflet retailer % does not match offer store %', doc.retailer_id, new.store_id;
  end if;

  if doc.valid_from is null or doc.valid_to is null then
    -- A leaflet without trustworthy validity must not be published as a current
    -- leaflet action. Preserve lineage; public filtering remains fail-closed.
    new.leaflet_id := resolved_leaflet_id;
    return new;
  end if;

  new.leaflet_id := resolved_leaflet_id;
  new.valid_from := greatest(coalesce(new.valid_from, doc.valid_from), doc.valid_from);
  new.valid_to := least(coalesce(new.valid_to, doc.valid_to), doc.valid_to);

  if new.valid_from > new.valid_to then
    raise exception 'Leaflet offer validity has no overlap with source leaflet % (% - %)',
      resolved_leaflet_id, doc.valid_from, doc.valid_to;
  end if;

  return new;
end;
$$;

drop trigger if exists offers_raw_leaflet_lineage_validity on public.offers_raw;
create trigger offers_raw_leaflet_lineage_validity
before insert or update of source_type, import_id, store_id, leaflet_id, valid_from, valid_to
on public.offers_raw
for each row execute function public.set_leaflet_offer_lineage_and_validity();

-- Re-run the trigger logic for existing genuine leaflet rows after backfill so their
-- effective public validity is immediately bounded by their document.
update public.offers_raw
set leaflet_id = leaflet_id
where source_type = 'leaflet'
  and leaflet_id is not null;

create or replace function public.sync_approved_candidate_leaflet_to_offer()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.approved_offer_id is not null and new.leaflet_id is not null then
    update public.offers_raw
    set leaflet_id = new.leaflet_id
    where id = new.approved_offer_id
      and source_type = 'leaflet'
      and leaflet_id is distinct from new.leaflet_id;
  end if;
  return new;
end;
$$;

drop trigger if exists leaflet_candidate_sync_offer_lineage on public.leaflet_item_candidates;
create trigger leaflet_candidate_sync_offer_lineage
after insert or update of approved_offer_id, leaflet_id
on public.leaflet_item_candidates
for each row execute function public.sync_approved_candidate_leaflet_to_offer();

-- Public, read-only leaflet catalog. It deliberately fails closed: only genuine
-- leaflet offers with known source documents and currently valid documents appear.
create or replace view public.leaflet_offers_visible
with (security_invoker = true)
as
select
  v.*,
  o.leaflet_id,
  d.source_url as leaflet_source_url,
  d.internal_leaflet_key,
  d.valid_from as leaflet_valid_from,
  d.valid_to as leaflet_valid_to
from public.offers_visible v
join public.offers_raw o on o.id = v.id
join public.leaflet_documents d on d.id = o.leaflet_id
where v.source_type = 'leaflet'
  and d.retailer_id = v.store_id
  and d.valid_from is not null
  and d.valid_to is not null
  and current_date between d.valid_from and d.valid_to
  and current_date between v.valid_from and v.valid_to;

grant select on public.leaflet_offers_visible to anon, authenticated;
