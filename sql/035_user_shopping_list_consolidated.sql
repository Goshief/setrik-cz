-- Konsolidovaná základní migrace nákupního seznamu (offer-only).
-- Nahrazuje spuštění 027_user_shopping_list.sql + 034_user_shopping_list_quantity.sql
-- v databázi, kde public.user_shopping_list dosud neexistuje.
-- Tuto migraci nespouštěj nad tabulkou vytvořenou starší migrací 027.

do $$
begin
  if to_regclass('public.user_shopping_list') is not null then
    raise exception
      'public.user_shopping_list already exists; consolidated bootstrap migration was not applied';
  end if;
end
$$;

create table public.user_shopping_list (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  list_key text not null,
  entry_type text not null default 'product',
  label text not null,
  offer_id text not null,
  quantity integer not null default 1,
  store_id text null,
  name_hint text null,
  created_at timestamptz not null default now(),

  constraint user_shopping_list_entry_type_product
    check (entry_type = 'product'),
  constraint user_shopping_list_list_key_not_blank
    check (btrim(list_key) <> ''),
  constraint user_shopping_list_offer_id_not_blank
    check (btrim(offer_id) <> ''),
  constraint user_shopping_list_quantity_positive
    check (quantity >= 1),
  constraint user_shopping_list_user_list_key_unique
    unique (user_id, list_key)
);

comment on table public.user_shopping_list is
  'Nákupní seznam přihlášeného uživatele; jeden řádek reprezentuje jednu konkrétní nabídku.';

comment on column public.user_shopping_list.list_key is
  'Technický klíč z makeListKey; quantity není součástí identity.';

comment on column public.user_shopping_list.offer_id is
  'Textové ID konkrétní nabídky používané aplikačním ShoppingListEntry.';

comment on column public.user_shopping_list.quantity is
  'Celé množství konkrétní nabídky, minimálně 1.';

alter table public.user_shopping_list enable row level security;

revoke all on table public.user_shopping_list from anon;
grant select, insert, update, delete on table public.user_shopping_list to authenticated;

create policy "user_shopping_list_select_own"
  on public.user_shopping_list
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "user_shopping_list_insert_own"
  on public.user_shopping_list
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "user_shopping_list_update_own"
  on public.user_shopping_list
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_shopping_list_delete_own"
  on public.user_shopping_list
  for delete
  to authenticated
  using (auth.uid() = user_id);
