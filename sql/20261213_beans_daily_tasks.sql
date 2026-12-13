create table if not exists public.beans_daily_task_completions (
  user_id uuid not null references auth.users(id) on delete cascade,
  task_key text not null,
  completed_on date not null,
  primary key (user_id, task_key, completed_on)
);
alter table public.beans_daily_task_completions enable row level security;
revoke all on table public.beans_daily_task_completions from public, anon, authenticated;
grant select on table public.beans_daily_task_completions to authenticated;
drop policy if exists beans_tasks_read_own on public.beans_daily_task_completions;
create policy beans_tasks_read_own on public.beans_daily_task_completions for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.complete_beans_daily_task(p_task text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null or p_task is null or p_task not in (
    'search', 'offer_detail', 'compare', 'shopping_add',
    'shopping_check', 'leaflet_open', 'leaflet_page', 'price_watch'
  ) then
    return false;
  end if;
  insert into public.beans_daily_task_completions (user_id, task_key, completed_on)
    values (account_id, p_task, (now() at time zone 'UTC')::date)
    on conflict do nothing;
  if not found then return false; end if;
  insert into public.user_beans as account (user_id, total_beans)
    values (account_id, 1)
    on conflict (user_id) do update set
      total_beans = account.total_beans + 1, updated_at = now();
  return true;
end;
$$;
revoke execute on function public.complete_beans_daily_task(text) from public, anon;
grant execute on function public.complete_beans_daily_task(text) to authenticated;
