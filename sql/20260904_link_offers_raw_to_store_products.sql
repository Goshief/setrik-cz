-- Link leaflet/source offers to stable retailer-specific product identities.
-- Existing public offer behavior stays unchanged; the new foreign key is additive.

alter table public.offers_raw
  add column if not exists store_product_id uuid
  references public.store_products(id)
  on delete set null;

create index if not exists offers_raw_store_product_id_idx
  on public.offers_raw (store_product_id)
  where store_product_id is not null;

comment on column public.offers_raw.store_product_id is
  'Stable retailer-specific product identity. NULL means the offer is not yet matched safely.';

-- Backfill only exact store_id + product_family_key identities that already exist
-- in store_products. Ambiguous/unclassified offers intentionally remain NULL.
update public.offers_raw o
set store_product_id = sp.id
from public.store_products sp
where o.store_product_id is null
  and coalesce(btrim(o.product_family_key), '') <> ''
  and sp.store_product_key = o.store_id || ':' || o.product_family_key
  and sp.is_active = true;

-- Keep future imports linked automatically whenever the canonical family is known.
-- Recompute the link when store/family/store_product_id changes so a stale or manual
-- cross-store FK cannot survive an identity change.
create or replace function public.assign_offer_store_product_id()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  matched_store_product_id uuid;
begin
  matched_store_product_id := null;

  if coalesce(btrim(new.store_id), '') <> ''
     and coalesce(btrim(new.product_family_key), '') <> '' then
    select sp.id
      into matched_store_product_id
    from public.store_products sp
    where sp.store_product_key = new.store_id || ':' || new.product_family_key
      and sp.is_active = true
    limit 1;
  end if;

  new.store_product_id := matched_store_product_id;
  return new;
end;
$$;

drop trigger if exists offers_raw_assign_store_product_id on public.offers_raw;
create trigger offers_raw_assign_store_product_id
before insert or update of store_id, product_family_key, store_product_id
on public.offers_raw
for each row
execute function public.assign_offer_store_product_id();
