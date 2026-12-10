-- Private sender credentials and bounded, retryable Web Push deliveries.
create table app_private.price_watch_push_sender (
  id boolean primary key default true check (id),
  sender_token text not null default (gen_random_uuid()::text || gen_random_uuid()::text),
  vapid_secret_id uuid
);
revoke all on app_private.price_watch_push_sender from public, anon, authenticated;
insert into app_private.price_watch_push_sender default values;

create table app_private.price_watch_push_delivery (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.price_watch_inbox(id) on delete cascade,
  device_id bigint not null references public.price_watch_push_devices(id) on delete cascade,
  attempts int not null default 0,
  available_at timestamptz not null default now(),
  completed_at timestamptz,
  response_status int,
  unique (event_id, device_id)
);
revoke all on app_private.price_watch_push_delivery from public, anon, authenticated;
create index price_watch_push_delivery_ready on app_private.price_watch_push_delivery(available_at, id)
  where completed_at is null and attempts < 3;

create function public.queue_price_watch_push_delivery()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into app_private.price_watch_push_delivery(event_id, device_id)
  select new.id, d.id from public.price_watches w
  join public.price_watch_push_devices d on d.user_id = w.user_id
  where w.id = new.watch_id order by d.id limit 5
  on conflict do nothing;
  return null;
end;
$$;
revoke execute on function public.queue_price_watch_push_delivery() from public, anon, authenticated;
create trigger queue_price_watch_push_delivery after insert on public.price_watch_inbox
  for each row execute function public.queue_price_watch_push_delivery();

create function public.price_watch_push_configuration(sender_token text)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('private_key', v.decrypted_secret::jsonb, 'public_key', c.application_server_key)
  from app_private.price_watch_push_sender s
  left join vault.decrypted_secrets v on v.id = s.vapid_secret_id
  left join public.price_watch_push_config c on c.id = s.id
  where s.id and s.sender_token = $1;
$$;

create function public.initialize_price_watch_push_keys(jwk jsonb, public_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  secret_id uuid;
begin
  select s.vapid_secret_id into secret_id from app_private.price_watch_push_sender s where id for update;
  if secret_id is null then
    secret_id := vault.create_secret(jwk::text, 'setrik_price_watch_vapid_private');
    update app_private.price_watch_push_sender set vapid_secret_id = secret_id where id;
    insert into public.price_watch_push_config(application_server_key) values(public_key);
  end if;
  return (select jsonb_build_object('private_key', v.decrypted_secret::jsonb, 'public_key', c.application_server_key)
          from vault.decrypted_secrets v cross join public.price_watch_push_config c
          where v.id = secret_id and c.id);
end;
$$;

create function public.claim_price_watch_push()
returns table(delivery_id bigint, endpoint text)
language sql security definer set search_path = '' as $$
  with batch as (
    select d.id from app_private.price_watch_push_delivery d
    join public.price_watch_inbox i on i.id = d.event_id
    where d.completed_at is null and d.attempts < 3 and d.available_at <= now()
      and i.read_at is null and i.created_at >= now() - interval '24 hours'
    order by d.available_at, d.id limit 20 for update of d skip locked
  ), updated as (
    update app_private.price_watch_push_delivery d
    set attempts = d.attempts + 1, available_at = now() + interval '10 minutes'
    from batch where d.id = batch.id returning d.id, d.device_id
  )
  select u.id, d.endpoint from updated u
  join public.price_watch_push_devices d on d.id = u.device_id;
$$;

create function public.finish_price_watch_push(delivery_id bigint, response_status int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if response_status in (404, 410) then
    delete from public.price_watch_push_devices where id = (
      select d.device_id from app_private.price_watch_push_delivery d where d.id = delivery_id
    );
    return;
  end if;
  update app_private.price_watch_push_delivery d
  set response_status = $2,
      completed_at = case when ($2 between 200 and 499 and $2 <> 429) or d.attempts >= 3 then now() end
  where d.id = delivery_id;
end;
$$;

revoke execute on function public.price_watch_push_configuration(text),
  public.initialize_price_watch_push_keys(jsonb, text), public.claim_price_watch_push(),
  public.finish_price_watch_push(bigint, int) from public, anon, authenticated;
grant execute on function public.price_watch_push_configuration(text),
  public.initialize_price_watch_push_keys(jsonb, text), public.claim_price_watch_push(),
  public.finish_price_watch_push(bigint, int) to service_role;

create function public.dispatch_price_watch_push()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from app_private.price_watch_push_sender where vapid_secret_id is null)
     or exists (
       select 1 from app_private.price_watch_push_delivery d
       join public.price_watch_inbox i on i.id = d.event_id
       where d.completed_at is null and d.attempts < 3 and d.available_at <= now()
         and i.read_at is null and i.created_at >= now() - interval '24 hours'
     ) then
    perform net.http_post(
      url := 'https://qeemacnpokbklmmyidet.supabase.co/functions/v1/price-watch-push',
      headers := (select jsonb_build_object('x-setrik-push-token', sender_token) from app_private.price_watch_push_sender where id),
      body := '{}'::jsonb,
      timeout_milliseconds := 15000
    );
  end if;
end;
$$;
revoke execute on function public.dispatch_price_watch_push() from public, anon, authenticated;
