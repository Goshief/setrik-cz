import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * Legacy name kept for server-component call sites. This module MUST NOT be
 * imported by browser components: catalog reads use the server-only
 * SUPABASE_SERVICE_ROLE_KEY, never a NEXT_PUBLIC credential.
 *
 * Admin client has no request cookies and cannot inherit a user JWT.
 */
export function createPublicSupabaseClient() {
  return getSupabaseAdmin();
}
