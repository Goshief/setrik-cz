-- Private account settings and inbox for server-side price watches.
create table public.price_watches (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_key text not null check (char_length(btrim(product_key)) between 1 and 240),
  product_name text not null check (char_length(btrim(product_name)) between 1 and 240),
  target_price numeric(12, 2) not null check (target_price > 0),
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
  unique (watch_id, offer_id, observed_price, target_price)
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
