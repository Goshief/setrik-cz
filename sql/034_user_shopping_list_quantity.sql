-- Quantity pro konkrétní nabídky v nákupním seznamu.
-- Navazuje na 027_user_shopping_list.sql.

alter table public.user_shopping_list
  add column if not exists quantity integer;

update public.user_shopping_list
set quantity = 1
where quantity is null or quantity < 1;

alter table public.user_shopping_list
  alter column quantity set default 1,
  alter column quantity set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.user_shopping_list'::regclass
      and conname = 'user_shopping_list_quantity_positive'
  ) then
    alter table public.user_shopping_list
      add constraint user_shopping_list_quantity_positive
      check (quantity >= 1);
  end if;
end
$$;

comment on column public.user_shopping_list.quantity is
  'Počet kusů konkrétní nabídky; není součástí list_key.';

drop policy if exists "user_shopping_list_update_own" on public.user_shopping_list;
create policy "user_shopping_list_update_own"
  on public.user_shopping_list
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
