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
