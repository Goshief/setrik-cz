-- =========================================================
-- 033_admin_access.sql
-- Admin access control pro stránky /admin a interní tabulky
-- =========================================================

begin;

-- 1) Seznam admin uživatelů
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

comment on table public.admin_users is 'Seznam admin uživatelů pro admin stránky a interní API.';

alter table public.admin_users enable row level security;

-- authenticated uživatel si smí přečíst jen svůj vlastní řádek
drop policy if exists "admin_users_read_own" on public.admin_users;
create policy "admin_users_read_own"
  on public.admin_users
  for select
  to authenticated
  using (auth.uid() = user_id);

-- 2) Helper funkce: je aktuální uživatel admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- 3) Zamknutí interních tabulek jen pro adminy
alter table public.imports enable row level security;
alter table public.offers_raw enable row level security;
alter table public.offers_quarantine enable row level security;

drop policy if exists "imports_select_for_admin_reports" on public.imports;
create policy "imports_select_for_admin_reports"
  on public.imports
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "offers_raw_select_for_admin_reports" on public.offers_raw;
create policy "offers_raw_select_for_admin_reports"
  on public.offers_raw
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "offers_quarantine_select_for_admin_reports" on public.offers_quarantine;
create policy "offers_quarantine_select_for_admin_reports"
  on public.offers_quarantine
  for select
  to authenticated
  using (public.is_admin());

commit;

-- =========================================================
-- DŮLEŽITÉ:
-- sem si vlož svého admin usera z Supabase Auth > Users
-- =========================================================
-- příklad:
-- insert into public.admin_users (user_id, email)
-- values ('SEM-DEJ-SVE-USER-UUID', 'admin@example.com')
-- on conflict (user_id) do update
-- set email = excluded.email;