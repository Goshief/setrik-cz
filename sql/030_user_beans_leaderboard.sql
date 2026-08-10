-- Tabulky pro žebříček zrnek (komponenta Leaderboard).
-- Spusť v Supabase SQL Editoru a uprav RLS podle potřeby.

-- ─── Profily (rozšíření auth.users) ───────────────────────────────────────

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Veřejný profil uživatele pro žebříček / UI.';

-- ─── Zrnka (kávová hra) ───────────────────────────────────────────────────

create table if not exists public.user_beans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  total_beans integer not null default 0 check (total_beans >= 0),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  updated_at timestamptz not null default now()
);

comment on table public.user_beans is 'Součty zrnek a streak pro žebříček.';

-- Nový uživatel → řádek v user_beans (volitelné)
create or replace function public.handle_new_user_beans()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_beans (user_id) values (new.id)
  on conflict (user_id) do nothing;
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_beans on auth.users;
create trigger on_auth_user_created_beans
  after insert on auth.users
  for each row execute function public.handle_new_user_beans();

-- RLS (anon může číst žebříček — jen příklad, zpřísni v produkci)
alter table public.profiles enable row level security;
alter table public.user_beans enable row level security;

drop policy if exists "profiles_public_read" on public.profiles;
create policy "profiles_public_read"
  on public.profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "user_beans_public_read" on public.user_beans;
create policy "user_beans_public_read"
  on public.user_beans for select
  to anon, authenticated
  using (true);

drop policy if exists "profiles_own_update" on public.profiles;
create policy "profiles_own_update"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_own_insert" on public.profiles;
create policy "profiles_own_insert"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);
