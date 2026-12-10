-- A device is registered only after the user explicitly enables browser push.
create table public.price_watch_push_devices (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique check (
    char_length(endpoint) <= 2048 and endpoint ~
    '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|web[.]push[.]apple[.]com)/[^[:space:]#]+$'
  ),
  registered_at timestamptz not null default now()
);
alter table public.price_watch_push_devices enable row level security;
revoke all on public.price_watch_push_devices from public, anon, authenticated;
grant select, delete on public.price_watch_push_devices to authenticated;
grant insert (endpoint) on public.price_watch_push_devices to authenticated;
create policy price_watch_push_devices_read_own on public.price_watch_push_devices
  for select to authenticated using (user_id = (select auth.uid()));
create policy price_watch_push_devices_delete_own on public.price_watch_push_devices
  for delete to authenticated using (user_id = (select auth.uid()));
create policy price_watch_push_devices_insert_own on public.price_watch_push_devices
  for insert to authenticated with check (user_id = (select auth.uid()));

create table public.price_watch_push_config (
  id boolean primary key default true check (id),
  application_server_key text not null check (application_server_key ~ '^[A-Za-z0-9_-]{87}$')
);
alter table public.price_watch_push_config enable row level security;
revoke all on public.price_watch_push_config from public, anon, authenticated;
grant select on public.price_watch_push_config to authenticated;
create policy price_watch_push_public_key on public.price_watch_push_config
  for select to authenticated using (true);
