import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createResilientFetch } from "@/lib/supabase/resilientFetch";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";

const PUBLIC_READ_TIMEOUT_MS = 8_000;

/**
 * Anonymous PostgREST client for public Server Components.
 * Must not call `cookies()` — that deadlocks OpenNext metadata on Cloudflare
 * and leaves `/nabidky/[slug]` streams unfinished after deploy.
 */
export function createPublicSupabaseClient(): SupabaseClient {
  const url = getSupabaseUrlFromEnv();
  const key = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!url || !key) {
    throw new Error("Chybí veřejná konfigurace Supabase.");
  }

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) =>
        createResilientFetch(PUBLIC_READ_TIMEOUT_MS)(input, {
          ...init,
          cache: "no-store",
        }),
    },
  });
}
