-- Applied in production Supabase project qeemacnpokbklmmyidet on 2026-09-21.
-- Phase 1 step 2: block public access to SECURITY DEFINER bulk leaflet offer RPC.
-- PUBLIC is the PostgreSQL implicit grant to every role; revoke it explicitly.
REVOKE EXECUTE ON FUNCTION public.get_active_leaflet_offers() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_leaflet_offers() TO service_role;
NOTIFY pgrst, 'reload schema';
