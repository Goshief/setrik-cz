-- P07: hardened follow-up to the already-applied 025 migration.
alter table public.offer_price_snapshots add column if not exists product_family_key text null;
create index if not exists idx_offer_price_snapshots_store_family_created on public.offer_price_snapshots (store_id, product_family_key, created_at desc);
create index if not exists idx_offer_price_snapshots_store_comparable_created on public.offer_price_snapshots (store_id, comparable_group_key, created_at desc);
create index if not exists idx_offer_price_snapshots_created_at on public.offer_price_snapshots (created_at desc);
create schema if not exists private;
drop trigger if exists offers_raw_after_insert_price_snapshot on public.offers_raw;
drop trigger if exists offers_raw_after_price_total_update_snapshot on public.offers_raw;
drop function if exists public.trg_offers_raw_price_snapshot();
create or replace function private.capture_offer_price_snapshot()
returns trigger language plpgsql security definer set search_path = pg_catalog, public, private as $$
begin
  if new.price_total is not null and new.price_total::numeric > 0
    and (tg_op = 'INSERT' or new.price_total is distinct from old.price_total) then
    insert into public.offer_price_snapshots
      (offers_raw_id, import_id, store_id, product_family_key, comparable_group_key, price_total, currency, snapshot_revision)
    values
      (new.id, new.import_id, coalesce(new.store_id::text, ''), new.product_family_key,
       new.comparable_group_key, new.price_total::numeric, coalesce(new.currency, 'CZK'),
       coalesce((select max(s.snapshot_revision) from public.offer_price_snapshots s where s.offers_raw_id = new.id), 0) + 1)
    on conflict (offers_raw_id, snapshot_revision) do nothing;
  end if;
  return new;
end; $$;
revoke all on function private.capture_offer_price_snapshot() from public, anon, authenticated;
grant execute on function private.capture_offer_price_snapshot() to service_role;
create trigger offers_raw_after_insert_price_snapshot after insert on public.offers_raw
  for each row execute function private.capture_offer_price_snapshot();
create trigger offers_raw_after_price_total_update_snapshot after update of price_total on public.offers_raw
  for each row when (old.price_total is distinct from new.price_total)
  execute function private.capture_offer_price_snapshot();
alter table public.offer_price_snapshots enable row level security;
drop policy if exists "offer_price_snapshots_select_public" on public.offer_price_snapshots;
create policy "offer_price_snapshots_select_public" on public.offer_price_snapshots
  for select to anon, authenticated using (true);
revoke all on table public.offer_price_snapshots from anon, authenticated;
grant select on table public.offer_price_snapshots to anon, authenticated;
grant all on table public.offer_price_snapshots to service_role;
grant usage, select on sequence public.offer_price_snapshots_id_seq to service_role;
insert into public.offer_price_snapshots
  (offers_raw_id, import_id, store_id, product_family_key, comparable_group_key, price_total, currency, created_at, snapshot_revision)
select o.id, o.import_id, coalesce(o.store_id::text, ''), o.product_family_key, o.comparable_group_key,
  o.price_total::numeric, coalesce(o.currency, 'CZK'), coalesce(o.valid_from::timestamptz, now()), 1
from public.offers_raw o where o.price_total is not null and o.price_total::numeric > 0
on conflict (offers_raw_id, snapshot_revision) do update
set product_family_key = excluded.product_family_key,
    comparable_group_key = excluded.comparable_group_key,
    currency = excluded.currency;
