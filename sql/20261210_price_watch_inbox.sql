-- Private account settings and inbox for server-side price watches.
create table public.price_watches (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_key text not null check (char_length(btrim(product_key)) between 1 and 240),
  product_name text not null check (char_length(btrim(product_name)) between 1 and 240),
  target_price numeric(12, 2) not null check (target_price > 0),
  last_evaluated_target numeric(12, 2),
  last_below_target boolean not null default false,
  crossing_no bigint not null default 0,
  unique (user_id, product_key)
);

create table public.price_watch_inbox (
  id bigint generated always as identity primary key,
  watch_id bigint not null references public.price_watches(id) on delete cascade,
  offer_id bigint not null,
  observed_price numeric(12, 2) not null check (observed_price > 0),
  target_price numeric(12, 2) not null check (target_price >= observed_price),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  crossing_no bigint not null,
  unique (watch_id, crossing_no)
);

create index price_watch_inbox_unread_idx
  on public.price_watch_inbox (watch_id, created_at desc) where read_at is null;

alter table public.price_watches enable row level security;
alter table public.price_watch_inbox enable row level security;
revoke all on public.price_watches, public.price_watch_inbox from public, anon, authenticated;
grant select, delete on public.price_watches to authenticated;
grant insert (product_key, product_name, target_price) on public.price_watches to authenticated;
grant update (product_name, target_price) on public.price_watches to authenticated;
grant select, update (read_at) on public.price_watch_inbox to authenticated;

create policy price_watches_read_own on public.price_watches
  for select to authenticated using (user_id = (select auth.uid()));
create policy price_watches_insert_own on public.price_watches
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy price_watches_update_own on public.price_watches
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy price_watches_delete_own on public.price_watches
  for delete to authenticated using (user_id = (select auth.uid()));

create policy price_watch_inbox_read_own on public.price_watch_inbox
  for select to authenticated using (exists (
    select 1 from public.price_watches as watch
    where watch.id = price_watch_inbox.watch_id and watch.user_id = (select auth.uid())
  ));
create policy price_watch_inbox_update_own on public.price_watch_inbox
  for update to authenticated using (exists (
    select 1 from public.price_watches as watch
    where watch.id = price_watch_inbox.watch_id and watch.user_id = (select auth.uid())
  ));

create index price_watches_product_key_idx on public.price_watches (product_key);

-- Called by the publication worker with affected comparable-group keys.
create function public.evaluate_price_watches(changed_keys text[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted_count integer;
begin
  if coalesce(cardinality(changed_keys), 0) not between 1 and 50 then
    raise exception 'Supply 1 to 50 comparable product keys';
  end if;

  with locked as materialized (
    select w.* from public.price_watches w
    where w.product_key = any(changed_keys)
    order by w.id
    for update
  ), keys as (
    select distinct product_key from locked
  ), best as (
    select distinct on (k.product_key) k.product_key, o.id, prices.price
    from keys k
    join public.offers_visible o on o.comparable_group_key = k.product_key
    cross join lateral (select least(
      coalesce(nullif(o.price_corrected_total, 0), nullif(o.price_total, 0), nullif(o.price_standard, 0)),
      nullif(o.price_after_sale, 0)
    ) as price) prices
    where o.is_active_today and not coalesce(o.price_public_blocked, false)
      and o.price_anomaly_severity is distinct from 'critical'
      and prices.price > 0
    order by k.product_key, prices.price, o.id
  ), decisions as (
    select w.id, b.id as offer_id, b.price, w.target_price,
      b.price <= w.target_price as below,
      b.price <= w.target_price and
        (not w.last_below_target or w.last_evaluated_target is distinct from w.target_price) as alert
    from locked w join best b on b.product_key = w.product_key
  ), updated as (
    update public.price_watches w
    set last_below_target = d.below, last_evaluated_target = d.target_price,
      crossing_no = w.crossing_no + case when d.alert then 1 else 0 end
    from decisions d where w.id = d.id
    returning w.id, w.crossing_no, d.offer_id, d.price, d.target_price, d.alert
  )
  insert into public.price_watch_inbox(watch_id, crossing_no, offer_id, observed_price, target_price)
  select id, crossing_no, offer_id, price, target_price from updated where alert
  on conflict (watch_id, crossing_no) do nothing;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

revoke execute on function public.evaluate_price_watches(text[]) from public, anon, authenticated;
grant execute on function public.evaluate_price_watches(text[]) to service_role;

-- At most one pending item per watched product. The revision keeps newer writes
-- queued if a worker processed an older snapshot.
create table public.price_watch_queue (
  product_key text primary key,
  queued_at timestamptz not null default now(),
  revision uuid not null default gen_random_uuid()
);
alter table public.price_watch_queue enable row level security;
revoke all on public.price_watch_queue from public, anon, authenticated;

create function public.queue_price_watch_offer_changes()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.price_watch_queue(product_key)
    select distinct changes.comparable_group_key from (select comparable_group_key from new_offers) changes
    where exists (
      select 1 from public.price_watches w where w.product_key = changes.comparable_group_key
    )
    on conflict (product_key) do update
      set revision = excluded.revision;
  elsif tg_op = 'DELETE' then
    insert into public.price_watch_queue(product_key)
    select distinct changes.comparable_group_key from (select comparable_group_key from old_offers) changes
    where exists (
      select 1 from public.price_watches w where w.product_key = changes.comparable_group_key
    )
    on conflict (product_key) do update
      set revision = excluded.revision;
  else -- UPDATE
    insert into public.price_watch_queue(product_key)
    select distinct changes.comparable_group_key from (select comparable_group_key from new_offers union select comparable_group_key from old_offers) changes
    where exists (
      select 1 from public.price_watches w where w.product_key = changes.comparable_group_key
    )
    on conflict (product_key) do update
      set revision = excluded.revision;
  end if;
  return null;
end;
$$;
revoke execute on function public.queue_price_watch_offer_changes() from public, anon, authenticated;

create trigger queue_price_watch_offers_insert after insert on public.offers_raw
  referencing new table as new_offers for each statement execute function public.queue_price_watch_offer_changes();
create trigger queue_price_watch_offers_update after update on public.offers_raw
  referencing old table as old_offers new table as new_offers for each statement execute function public.queue_price_watch_offer_changes();
create trigger queue_price_watch_offers_delete after delete on public.offers_raw
  referencing old table as old_offers for each statement execute function public.queue_price_watch_offer_changes();

create function public.queue_price_watch_target()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.price_watch_queue(product_key) values (new.product_key)
  on conflict (product_key) do update set revision = excluded.revision;
  return null;
end;
$$;
revoke execute on function public.queue_price_watch_target() from public, anon, authenticated;

create trigger queue_price_watch_target after insert or update of target_price on public.price_watches
  for each row execute function public.queue_price_watch_target();

create function public.process_price_watch_queue()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  keys text[];
  revisions jsonb;
  events_created integer;
begin
  select array_agg(batch.product_key), jsonb_object_agg(batch.product_key, batch.revision)
  into keys, revisions
  from (
    select product_key, revision from public.price_watch_queue
    order by queued_at, product_key limit 50
  ) batch;
  if keys is null then return 0; end if;
  events_created := public.evaluate_price_watches(keys);
  delete from public.price_watch_queue q
    where q.product_key = any(keys) and q.revision::text = revisions->>q.product_key;
  return events_created;
end;
$$;
revoke execute on function public.process_price_watch_queue() from public, anon, authenticated;
grant execute on function public.process_price_watch_queue() to service_role;

-- Resolve the public offer on the server. Browser clients cannot write to the
-- settings table directly or add an unlimited number of watched groups.
revoke insert (product_key, product_name, target_price) on public.price_watches from authenticated;
revoke update (product_name, target_price) on public.price_watches from authenticated;

create function public.save_price_watch(watch_product_key text, watch_target numeric)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  public_name text;
begin
  if owner_id is null then raise exception 'Sign in to save a price watch'; end if;
  if watch_target is null or watch_target <= 0 or watch_target > 9999999999.99
    or round(watch_target, 2) <> watch_target
    or coalesce(char_length(btrim(watch_product_key)), 0) not between 1 and 240 then
    raise exception 'Invalid watch target';
  end if;

  select left(o.extracted_name, 240) into public_name
  from public.offers_visible o
  where o.comparable_group_key = watch_product_key and o.is_active_today
    and not coalesce(o.price_public_blocked, false)
    and o.price_anomaly_severity is distinct from 'critical'
  order by o.id limit 1;
  if public_name is null then raise exception 'Active comparable offer required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 162));
  if not exists(select 1 from public.price_watches w
                where w.user_id = owner_id and w.product_key = watch_product_key)
     and (select count(*) from public.price_watches w where w.user_id = owner_id) >= 20 then
    raise exception 'Maximum 20 price watches per account';
  end if;

  insert into public.price_watches(user_id, product_key, product_name, target_price)
  values(owner_id, watch_product_key, public_name, watch_target)
  on conflict (user_id, product_key) do update
    set product_name = excluded.product_name, target_price = excluded.target_price;
end;
$$;

revoke execute on function public.save_price_watch(text, numeric) from public, anon;
grant execute on function public.save_price_watch(text, numeric) to authenticated;
