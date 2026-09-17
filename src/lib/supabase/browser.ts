import { createBrowserClient } from "@supabase/ssr";
import { createResilientFetch } from "@/lib/supabase/resilientFetch";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";

/**
 * Klient pro prohlížeč — session v cookies (stejně jako middleware).
 */
export function createBrowserSupabaseClient() {
  const url = getSupabaseUrlFromEnv();
  const key = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!url || !key) {
    throw new Error("Chybí NEXT_PUBLIC_SUPABASE_URL a klíč v .env.local");
  }
  return createBrowserClient(url, key, {
    global: {
      fetch: createResilientFetch(8_000),
    },
  });
}
