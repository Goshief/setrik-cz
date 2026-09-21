-- Emergency production incident containment applied on 2026-09-21 to Setrik Supabase.
-- This file mirrors the already-applied Supabase migration
-- incident_containment_restrict_price_history_and_raw_offers_20260921.
-- DO NOT re-enable bulk public access in later migrations.
-- Intentional trade-off: anonymous history widgets may show unavailable
-- until a bounded, authenticated/server-mediated history endpoint exists.
revoke select on table public.offer_price_snapshots from anon, authenticated;
drop policy if exists "offer_price_snapshots_select_public"
  on public.offer_price_snapshots;
drop policy if exists "Public read offers"
  on public.offers_raw;
