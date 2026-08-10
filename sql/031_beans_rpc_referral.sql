-- Rozšíření zrnek: sloupce pro idempotenci, RPC (bez přímého UPDATE z klienta), referral.
-- Spusť po 030_user_beans_leaderboard.sql

-- ─── Sloupce pro denní logiku (UTC datum) ────────────────────────────────

alter table public.user_beans
  add column if not exists last_streak_visit_ymd date;

alter table public.user_beans
  add column if not exists last_daily_bonus_ymd date;

alter table public.user_beans
  add column if not exists last_watchlist_bean_ymd date;

comment on column public.user_beans.last_streak_visit_ymd is 'Poslední den, který posunul streak.';
comment on column public.user_beans.last_daily_bonus_ymd is 'Poslední den +1 zrnko za návštěvu /zrnka.';
comment on column public.user_beans.last_watchlist_bean_ymd is 'Poslední den +1 za přidání do sledovaných.';

-- ─── Referral (základ — napojení na registraci dodělej v Auth hook / Edge) ─

create table if not exists public.referral_codes (
  code text primary key,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.referral_redemptions (
  referred_user_id uuid primary key references auth.users (id) on delete cascade,
  referrer_user_id uuid not null references auth.users (id) on delete cascade,
  code text,
  beans_awarded_referrer int not null default 0,
  beans_awarded_referred int not null default 0,
  created_at timestamptz not null default now()
);

comment on table public.referral_codes is 'Uživatelské referral kódy.';
comment on table public.referral_redemptions is 'Kdo koho pozval (1× na uživatele).';

alter table public.referral_codes enable row level security;
alter table public.referral_redemptions enable row level security;

drop policy if exists "referral_codes_read_own" on public.referral_codes;
create policy "referral_codes_read_own"
  on public.referral_codes for select
  to authenticated
  using (owner_user_id = auth.uid());

drop policy if exists "referral_redemptions_read_own" on public.referral_redemptions;
create policy "referral_redemptions_read_own"
  on public.referral_redemptions for select
  to authenticated
  using (referrer_user_id = auth.uid() or referred_user_id = auth.uid());

-- Pozn.: veřejné čtení user_beans zůstává z 030 (žebříček). Zápis jen přes RPC (security definer).

-- ─── RPC: návštěva stránky /zrnka (streak + denní +1) ─────────────────────

create or replace function public.beans_on_page_visit()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  u uuid := auth.uid();
  today date := (timezone('utc', now()))::date;
  b record;
  new_streak int;
  new_total int;
  new_longest int;
begin
  if u is null then
    return json_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  select * into b from public.user_beans where user_id = u;

  if not found then
    insert into public.user_beans (
      user_id, total_beans, current_streak, longest_streak,
      last_streak_visit_ymd, last_daily_bonus_ymd
    )
    values (u, 1, 1, 1, today, today)
    returning * into b;
    return json_build_object(
      'ok', true,
      'total_beans', b.total_beans,
      'current_streak', b.current_streak,
      'longest_streak', b.longest_streak
    );
  end if;

  new_streak := b.current_streak;
  if b.last_streak_visit_ymd is null then
    new_streak := 1;
  elsif b.last_streak_visit_ymd = today then
    new_streak := b.current_streak;
  elsif b.last_streak_visit_ymd = today - 1 then
    new_streak := b.current_streak + 1;
  else
    new_streak := 1;
  end if;

  new_longest := greatest(b.longest_streak, new_streak);
  new_total := b.total_beans;

  if b.last_daily_bonus_ymd is distinct from today then
    new_total := new_total + 1;
  end if;

  update public.user_beans set
    total_beans = new_total,
    current_streak = new_streak,
    longest_streak = new_longest,
    last_streak_visit_ymd = today,
    last_daily_bonus_ymd = case
      when b.last_daily_bonus_ymd is distinct from today then today
      else b.last_daily_bonus_ymd
    end,
    updated_at = now()
  where user_id = u;

  return json_build_object(
    'ok', true,
    'total_beans', new_total,
    'current_streak', new_streak,
    'longest_streak', new_longest
  );
end;
$$;

-- ─── RPC: +1 za přidání do sledovaných (max 1× denně) ─────────────────────

create or replace function public.beans_on_watchlist_add()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  u uuid := auth.uid();
  today date := (timezone('utc', now()))::date;
  b record;
  new_total int;
begin
  if u is null then
    return json_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  select * into b from public.user_beans where user_id = u;
  if not found then
    perform public.beans_on_page_visit();
    select * into b from public.user_beans where user_id = u;
  end if;

  if b.last_watchlist_bean_ymd = today then
    return json_build_object(
      'ok', true,
      'awarded', false,
      'total_beans', b.total_beans,
      'reason', 'already_today'
    );
  end if;

  new_total := b.total_beans + 1;

  update public.user_beans set
    total_beans = new_total,
    last_watchlist_bean_ymd = today,
    updated_at = now()
  where user_id = u;

  return json_build_object(
    'ok', true,
    'awarded', true,
    'total_beans', new_total
  );
end;
$$;

grant execute on function public.beans_on_page_visit() to authenticated;
grant execute on function public.beans_on_watchlist_add() to authenticated;

-- Přímé UPDATE user_beans z klienta zakázat (zápis jen přes RPC — security definer obchází RLS).

drop policy if exists "user_beans_no_direct_update" on public.user_beans;
create policy "user_beans_no_direct_update"
  on public.user_beans for update
  to authenticated
  using (false)
  with check (false);
