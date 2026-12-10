alter table public.price_watch_inbox
  add column store_id text,
  add column image_url text,
  add column valid_to date;

create function public.snapshot_price_watch_offer()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  select o.store_id, o.image_url, o.valid_to
    into new.store_id, new.image_url, new.valid_to
  from public.offers_visible o where o.id = new.offer_id;
  return new;
end;
$$;

revoke execute on function public.snapshot_price_watch_offer() from public, anon, authenticated;
create trigger snapshot_price_watch_offer before insert on public.price_watch_inbox
  for each row execute function public.snapshot_price_watch_offer();
