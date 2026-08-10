-- Nákupní seznam (produkt / kategorie / produkt+obchod) — po přihlášení sync, úspory z aktuálních nabídek.
-- Spusť v Supabase SQL Editoru po 026_user_watchlist.sql.

create table if not exists public.user_shopping_list (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  list_key text not null,
  entry_type text not null check (entry_type in ('product', 'category', 'product_store')),
  label text not null,
  offer_id text null,
  category text null,
  store_id text null,
  name_hint text null,
  created_at timestamptz not null default now(),
  unique (user_id, list_key)
);

create index if not exists idx_user_shopping_list_user
  on public.user_shopping_list (user_id);

comment on table public.user_shopping_list is
  'Nákupní seznam: list_key z makeListKey (product / category / product_store).';

alter table public.user_shopping_list enable row level security;

drop policy if exists "user_shopping_list_select_own" on public.user_shopping_list;
create policy "user_shopping_list_select_own"
  on public.user_shopping_list
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "user_shopping_list_insert_own" on public.user_shopping_list;
create policy "user_shopping_list_insert_own"
  on public.user_shopping_list
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "user_shopping_list_delete_own" on public.user_shopping_list;
create policy "user_shopping_list_delete_own"
  on public.user_shopping_list
  for delete
  to authenticated
  using (auth.uid() = user_id);
