-- Sledované produkty pro přihlášené uživatele (sync místo jen localStorage).
-- Spusť v Supabase SQL Editoru po zapnutí Auth (Email) v Dashboard → Authentication.

create table if not exists public.user_watchlist (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  product_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, product_key)
);

create index if not exists idx_user_watchlist_user
  on public.user_watchlist (user_id);

comment on table public.user_watchlist is
  'Sledované produkty: product_key odpovídá id na kartě přehledu (např. "123-0" nebo "demo-1").';

alter table public.user_watchlist enable row level security;

drop policy if exists "user_watchlist_select_own" on public.user_watchlist;
create policy "user_watchlist_select_own"
  on public.user_watchlist
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "user_watchlist_insert_own" on public.user_watchlist;
create policy "user_watchlist_insert_own"
  on public.user_watchlist
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "user_watchlist_delete_own" on public.user_watchlist;
create policy "user_watchlist_delete_own"
  on public.user_watchlist
  for delete
  to authenticated
  using (auth.uid() = user_id);
