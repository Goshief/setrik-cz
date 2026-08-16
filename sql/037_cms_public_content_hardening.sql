-- =========================================================
-- 037_cms_public_content_hardening.sql
-- Forward-only repair for the broad public SELECT policy introduced by 036.
-- PREPARE ONLY - do not apply to remote/production without a reviewed rollout.
-- =========================================================

begin;

alter table public.content_entries enable row level security;

drop policy if exists "content_entries_anon_select_published" on public.content_entries;
drop policy if exists "content_entries_public_select_published" on public.content_entries;

-- Remove table-wide access first. The service_role and object owner are untouched.
revoke all on table public.content_entries from anon, authenticated;

-- Public callers can see only rows that were explicitly published.
create policy "content_entries_public_select_published"
  on public.content_entries
  for select
  to anon, authenticated
  using (published_at is not null);

-- Column grants prevent Data API clients from selecting draft/admin/audit fields.
grant select (
  content_key,
  default_value,
  approved_value,
  seo_title,
  seo_description,
  seo_keywords,
  search_keywords,
  published_at
) on table public.content_entries to anon, authenticated;

drop view if exists public.content_entries_public;
create view public.content_entries_public
with (security_invoker = true)
as
select
  content_key,
  coalesce(nullif(approved_value, ''), default_value) as value,
  seo_title,
  seo_description,
  seo_keywords,
  search_keywords,
  published_at
from public.content_entries
where published_at is not null;

revoke all on table public.content_entries_public from public, anon, authenticated;
grant select on table public.content_entries_public to anon, authenticated;

comment on view public.content_entries_public is
  'Public, published-only CMS projection. Draft and admin override values are intentionally excluded.';

commit;
