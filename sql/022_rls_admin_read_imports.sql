-- Admin stránka /admin/last-import a GET /api/import/last potřebují SELECT na:
--   public.imports, public.offers_raw, public.offers_quarantine
-- Spusť v Supabase SQL Editoru, pokud hláška obsahuje „permission denied“, „JWT“, nebo prázdná data kvůli RLS.
--
-- VAROVÁNÍ: politiky níže povolí čtení všech řádků rolím anon + authenticated.
-- Na produkci zvažte jen authenticated, nebo service role jen na serveru.

-- ─── imports ─────────────────────────────────────────────────────────────
alter table public.imports enable row level security;

drop policy if exists "imports_select_for_admin_reports" on public.imports;
create policy "imports_select_for_admin_reports"
  on public.imports
  for select
  to anon, authenticated
  using (true);

-- ─── offers_raw ──────────────────────────────────────────────────────────
alter table public.offers_raw enable row level security;

drop policy if exists "offers_raw_select_for_admin_reports" on public.offers_raw;
create policy "offers_raw_select_for_admin_reports"
  on public.offers_raw
  for select
  to anon, authenticated
  using (true);

-- ─── offers_quarantine ───────────────────────────────────────────────────
alter table public.offers_quarantine enable row level security;

drop policy if exists "offers_quarantine_select_for_admin_reports" on public.offers_quarantine;
create policy "offers_quarantine_select_for_admin_reports"
  on public.offers_quarantine
  for select
  to anon, authenticated
  using (true);
