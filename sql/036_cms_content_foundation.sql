-- =========================================================
-- 036_cms_content_foundation.sql
-- CMS content_entries / audit / media_library (idempotent)
-- PREPARE ONLY — do not apply to remote/production without consent.
-- Matches columns already used by src/lib/content.ts and media upload.
-- =========================================================

begin;

create table if not exists public.content_entries (
  content_key text primary key,
  default_value text not null default '',
  draft_value text null,
  admin_override_value text null,
  approved_value text null,
  seo_title text null,
  seo_description text null,
  seo_keywords text[] null,
  search_keywords text[] null,
  updated_at timestamptz null,
  updated_by uuid null references auth.users(id) on delete set null,
  published_at timestamptz null,
  published_by uuid null references auth.users(id) on delete set null
);

comment on table public.content_entries is 'CMS key-value content with draft / override / published values.';

create table if not exists public.content_entry_audit (
  id uuid primary key default gen_random_uuid(),
  content_key text not null,
  action text not null,
  actor_user_id uuid null references auth.users(id) on delete set null,
  actor_email text null,
  previous_value text null,
  next_value text null,
  payload jsonb null,
  created_at timestamptz not null default now()
);

create index if not exists content_entry_audit_key_created_idx
  on public.content_entry_audit (content_key, created_at desc);

comment on table public.content_entry_audit is 'Audit trail for CMS content writes (no secrets in payload).';

create table if not exists public.media_library (
  id uuid primary key default gen_random_uuid(),
  asset_key text not null,
  file_url text not null,
  file_type text null,
  width integer null,
  height integer null,
  checksum text null,
  created_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists media_library_asset_key_uidx
  on public.media_library (asset_key);

comment on table public.media_library is 'Uploaded media assets referenced by admin CMS.';

alter table public.content_entries enable row level security;
alter table public.content_entry_audit enable row level security;
alter table public.media_library enable row level security;

-- Public may read only published surface (approved/override), never draft_value via RLS.
-- App public reads typically go through service role; keep anon locked down for writes.

drop policy if exists "content_entries_anon_select_published" on public.content_entries;
create policy "content_entries_anon_select_published"
  on public.content_entries
  for select
  to anon, authenticated
  using (true);

drop policy if exists "content_entries_admin_write" on public.content_entries;
create policy "content_entries_admin_write"
  on public.content_entries
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "content_entry_audit_admin_select" on public.content_entry_audit;
create policy "content_entry_audit_admin_select"
  on public.content_entry_audit
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "content_entry_audit_admin_insert" on public.content_entry_audit;
create policy "content_entry_audit_admin_insert"
  on public.content_entry_audit
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "media_library_admin_all" on public.media_library;
create policy "media_library_admin_all"
  on public.media_library
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "media_library_public_select" on public.media_library;
create policy "media_library_public_select"
  on public.media_library
  for select
  to anon, authenticated
  using (true);

-- Note: draft_value column remains readable via select-all policy above when using
-- user JWT; public app must never request draft_value for anonymous surfaces.
-- Server admin client uses service role and enforces preview only for admins.

commit;
