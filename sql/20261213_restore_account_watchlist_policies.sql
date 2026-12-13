alter table public.user_watchlist enable row level security;
revoke all on public.user_watchlist from public, anon, authenticated;
grant select, insert, delete on public.user_watchlist to authenticated;

drop policy if exists user_watchlist_select_own on public.user_watchlist;
create policy user_watchlist_select_own on public.user_watchlist for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists user_watchlist_insert_own on public.user_watchlist;
create policy user_watchlist_insert_own on public.user_watchlist for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists user_watchlist_delete_own on public.user_watchlist;
create policy user_watchlist_delete_own on public.user_watchlist for delete to authenticated using ((select auth.uid()) = user_id);
create unique index if not exists user_watchlist_account_product_unique on public.user_watchlist (user_id, product_key);
