-- Mirrors emergency production Supabase migration
-- incident_containment_revoke_active_view_public_read_20260921.
-- The legacy offers_active view contains broad operational source fields.
-- It is not the active public offers_visible feed.
REVOKE SELECT ON TABLE public.offers_active FROM anon, authenticated;
