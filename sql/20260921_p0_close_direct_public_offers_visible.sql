-- Applied to production Supabase project qeemacnpokbklmmyidet on 2026-09-21.
-- Phase 1 / step 1: deny direct public Data API reads of the catalog view.
-- This intentionally makes legacy anon-key catalog loaders fail closed until
-- they are migrated to a scoped server endpoint. service_role remains allowed.
REVOKE SELECT ON TABLE public.offers_visible FROM anon, authenticated;
NOTIFY pgrst, 'reload schema';
