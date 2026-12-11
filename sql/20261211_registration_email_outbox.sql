create table if not exists public.registration_email_outbox (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  registered_at timestamptz not null,
  retry_after timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.registration_email_outbox enable row level security;
revoke all on public.registration_email_outbox from public, anon, authenticated;
grant select, update on public.registration_email_outbox to service_role;
create index if not exists registration_email_outbox_pending
  on public.registration_email_outbox (retry_after, registered_at)
  where sent_at is null;

create or replace function public.enqueue_registration_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is not null and new.email <> '' and not new.is_anonymous then
    insert into public.registration_email_outbox (user_id, email, registered_at)
      values (new.id, new.email, new.created_at)
      on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.enqueue_registration_email() from public, anon, authenticated;
create trigger enqueue_registration_email after insert on auth.users
  for each row execute function public.enqueue_registration_email();

create or replace function public.claim_registration_emails()
returns table (user_id uuid, email text, registered_at timestamptz)
language sql set search_path = '' as $$
  with pending as (
    select job.user_id from public.registration_email_outbox job
    where job.sent_at is null and job.retry_after <= now()
    order by job.registered_at, job.user_id
    limit 10 for update skip locked
  )
  update public.registration_email_outbox job
  set retry_after = now() + interval '10 minutes'
  from pending
  where job.user_id = pending.user_id
  returning job.user_id, job.email, job.registered_at;
$$;
revoke all on function public.claim_registration_emails() from public, anon, authenticated;
grant execute on function public.claim_registration_emails() to service_role;
