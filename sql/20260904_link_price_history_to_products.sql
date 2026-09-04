-- Bod 4: keep the existing offer_price_snapshots history table and add stable
-- product identity. Historical rows remain source observations while callers can
-- now query price history by exact store product or canonical product.

alter table public.offer_price_snapshots
  add column if not exists store_product_id uuid,
  add column if not exists product_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'offer_price_snapshots_store_product_id_fkey'
      and conrelid = 'public.offer_price_snapshots'::regclass
  ) then
    alter table public.offer_price_snapshots
      add constraint offer_price_snapshots_store_product_id_fkey
      foreign key (store_product_id)
      references public.store_products(id)
      on delete set null;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'offer_price_snapshots_product_id_fkey'
      and conrelid = 'public.offer_price_snapshots'::regclass
  ) then
    alter table public.offer_price_snapshots
      add constraint offer_price_snapshots_product_id_fkey
      foreign key (product_id)
      references public.products(id)
      on delete set null;
  end if;
end
$$;

create index if not exists idx_offer_price_snapshots_store_product_created
  on public.offer_price_snapshots (store_product_id, created_at desc)
  where store_product_id is not null;

create index if not exists idx_offer_price_snapshots_product_created
  on public.offer_price_snapshots (product_id, created_at desc)
  where product_id is not null;

-- Existing history is backfilled only from the explicit offer -> store_product
-- relationship created in bod 3. Ambiguous/unmatched offers intentionally stay NULL.
update public.offer_price_snapshots s
set store_product_id = o.store_product_id,
    product_id = sp.product_id
from public.offers_raw o
left join public.store_products sp on sp.id = o.store_product_id
where o.id = s.offers_raw_id
  and o.store_product_id is not null
  and (
    s.store_product_id is distinct from o.store_product_id
    or s.product_id is distinct from sp.product_id
  );

create or replace function public.set_offer_price_snapshot_product_identity()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_store_product_id uuid;
  v_product_id uuid;
begin
  select o.store_product_id, sp.product_id
    into v_store_product_id, v_product_id
  from public.offers_raw o
  left join public.store_products sp on sp.id = o.store_product_id
  where o.id = new.offers_raw_id;

  if v_store_product_id is null then
    new.store_product_id := null;
    new.product_id := null;
  else
    new.store_product_id := v_store_product_id;
    new.product_id := v_product_id;
  end if;

  return new;
end;
$$;

drop trigger if exists offer_price_snapshots_set_product_identity
  on public.offer_price_snapshots;

create trigger offer_price_snapshots_set_product_identity
before insert or update of offers_raw_id
on public.offer_price_snapshots
for each row
execute function public.set_offer_price_snapshot_product_identity();

comment on column public.offer_price_snapshots.store_product_id is
  'Exact retailer product identity inherited from offers_raw.store_product_id; NULL when the offer is not safely matched.';
comment on column public.offer_price_snapshots.product_id is
  'Canonical product identity inherited through store_products.product_id; NULL when exact identity is unavailable.';
