-- Historie cen: snapshot při INSERTu a skutečné změně price_total v offers_raw.
-- Spusť v Supabase SQL Editoru po nasazení aplikace.
--
-- 1) Tabulka snapshotů (časová řada podle obchodu + srovnatelný klíč produktu)
-- 2) Trigger: nový řádek v offers_raw → jeden záznam historie
-- 3) RLS: čtení pro anon/authenticated (stejně jako u nabídek)
-- 4) Volitelný backfill ze stávajících řádků offers_raw

create table if not exists public.offer_price_snapshots (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  offers_raw_id bigint not null references public.offers_raw (id) on delete cascade,
  import_id uuid null references public.imports (id) on delete set null,
  store_id text not null,
  comparable_group_key text null,
  price_total numeric not null,
  currency text null default 'CZK',
  snapshot_revision integer not null check (snapshot_revision > 0),
  constraint offer_price_snapshots_offers_raw_id_snapshot_revision_key
    unique (offers_raw_id, snapshot_revision)
);

comment on table public.offer_price_snapshots is
  'Časová řada cen z importů; agregace podle (store_id, comparable_group_key) nebo podle offers_raw_id.';

create index if not exists idx_offer_price_snapshots_lookup
  on public.offer_price_snapshots (store_id, comparable_group_key, created_at desc);

create index if not exists idx_offer_price_snapshots_created
  on public.offer_price_snapshots (created_at desc);

-- Trigger běží s právy vlastníka funkce → nemusí mít anon INSERT na tabulku.
create or replace function public.trg_offers_raw_price_snapshot()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.price_total is not null
    and (tg_op = 'INSERT' or new.price_total is distinct from old.price_total) then
    insert into public.offer_price_snapshots (
      offers_raw_id,
      import_id,
      store_id,
      comparable_group_key,
      price_total,
      snapshot_revision
    )
    values (
      new.id,
      new.import_id,
      coalesce(new.store_id::text, ''),
      new.comparable_group_key,
      new.price_total::numeric,
      coalesce((
        select max(s.snapshot_revision)
        from public.offer_price_snapshots s
        where s.offers_raw_id = new.id
      ), 0) + 1
    )
    on conflict (offers_raw_id, snapshot_revision) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists offers_raw_after_insert_price_snapshot on public.offers_raw;
drop trigger if exists offers_raw_after_price_total_update_snapshot on public.offers_raw;

create trigger offers_raw_after_insert_price_snapshot
  after insert on public.offers_raw
  for each row
  execute procedure public.trg_offers_raw_price_snapshot();

create trigger offers_raw_after_price_total_update_snapshot
  after update of price_total on public.offers_raw
  for each row
  when (old.price_total is distinct from new.price_total)
  execute procedure public.trg_offers_raw_price_snapshot();

-- RLS
alter table public.offer_price_snapshots enable row level security;

drop policy if exists "offer_price_snapshots_select_public" on public.offer_price_snapshots;
create policy "offer_price_snapshots_select_public"
  on public.offer_price_snapshots
  for select
  to anon, authenticated
  using (true);

-- Backfill: jeden snapshot na existující řádek (bez duplicit)
insert into public.offer_price_snapshots (
  offers_raw_id,
  import_id,
  store_id,
  comparable_group_key,
  price_total,
  created_at,
  snapshot_revision
)
select
  o.id,
  o.import_id,
  coalesce(o.store_id::text, ''),
  o.comparable_group_key,
  o.price_total::numeric,
  coalesce(o.valid_from::timestamptz, now()),
  1
from public.offers_raw o
where o.price_total is not null
on conflict (offers_raw_id, snapshot_revision) do nothing;
