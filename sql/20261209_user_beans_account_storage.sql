create table public.user_beans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  total_beans integer not null default 0 check (total_beans >= 0),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  updated_at timestamptz not null default now(),
  last_streak_visit_ymd date,
  last_daily_bonus_ymd date,
  last_watchlist_bean_ymd date
);

alter table public.user_beans enable row level security;
revoke all on public.user_beans from public, anon, authenticated;
grant select on public.user_beans to authenticated;

create policy user_beans_read_own on public.user_beans
  for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.beans_on_page_visit()
returns json
language plpgsql
security definer
set search_path = ''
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

  insert into public.user_beans (user_id) values (u) on conflict (user_id) do nothing;
  select * into b from public.user_beans where user_id = u for update;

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
set search_path = ''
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

  select * into b from public.user_beans where user_id = u for update;
  if not found then
    perform public.beans_on_page_visit();
    select * into b from public.user_beans where user_id = u for update;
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

revoke execute on function public.beans_on_page_visit() from public, anon;
revoke execute on function public.beans_on_watchlist_add() from public, anon;
grant execute on function public.beans_on_page_visit() to authenticated;
grant execute on function public.beans_on_watchlist_add() to authenticated;
