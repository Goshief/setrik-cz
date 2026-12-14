create table public.loyalty_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  store text not null check (char_length(btrim(store)) between 1 and 60),
  code text not null check (code ~ '^[0-9]{6,32}$'),
  format text not null check (format in ('ean13', 'ean8', 'upca', 'number')),
  created_at timestamptz not null default now(),
  unique (user_id, store, code)
);
alter table public.loyalty_cards enable row level security;
revoke all on public.loyalty_cards from public, anon, authenticated;
grant select, delete on public.loyalty_cards to authenticated;
grant insert (store, code, format), update (store, code, format) on public.loyalty_cards to authenticated;
create policy "Manage own loyalty cards" on public.loyalty_cards
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
