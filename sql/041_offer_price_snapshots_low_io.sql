-- Low-I/O hardening for price history snapshots.
-- Avoids SELECT max(snapshot_revision) for every offer insert/update.
-- Uses one cheap PostgreSQL sequence value instead.

create sequence if not exists public.offer_price_snapshot_revision_seq
  as integer
  increment by 1
  minvalue 1
  start with 1
  cache 100;

-- Advance the sequence beyond any revision already stored.
select setval(
  'public.offer_price_snapshot_revision_seq',
  greatest(
    coalesce((select max(snapshot_revision) from public.offer_price_snapshots), 0) + 1,
    1
  ),
  false
);

create or replace function private.capture_offer_price_snapshot()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.price_total is not null
    and new.price_total::numeric > 0
    and (tg_op = 'INSERT' or new.price_total is distinct from old.price_total) then

    insert into public.offer_price_snapshots (
      offers_raw_id,
      import_id,
      store_id,
      product_family_key,
      comparable_group_key,
      price_total,
      currency,
      snapshot_revision
    )
    values (
      new.id,
      new.import_id,
      coalesce(new.store_id::text, ''),
      new.product_family_key,
      new.comparable_group_key,
      new.price_total::numeric,
      coalesce(new.currency, 'CZK'),
      nextval('public.offer_price_snapshot_revision_seq')::integer
    );
  end if;

  return new;
end;
$$;

revoke all on function private.capture_offer_price_snapshot() from public, anon, authenticated;
grant execute on function private.capture_offer_price_snapshot() to service_role;

grant usage, select on sequence public.offer_price_snapshot_revision_seq to service_role;

-- Keep only the indexes used by current history reads.
create index if not exists idx_offer_price_snapshots_store_family_created
  on public.offer_price_snapshots (store_id, product_family_key, created_at desc);

create index if not exists idx_offer_price_snapshots_store_comparable_created
  on public.offer_price_snapshots (store_id, comparable_group_key, created_at desc);

create index if not exists idx_offer_price_snapshots_created_at
  on public.offer_price_snapshots (created_at desc);
