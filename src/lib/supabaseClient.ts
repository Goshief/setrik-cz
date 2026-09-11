import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createResilientFetch } from "./supabase/resilientFetch";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
  isSupabaseEnvComplete,
} from "./supabaseEnv";

// Stejné proměnné jako v Supabase Dashboard → Settings → API.
// NEXT_PUBLIC_* se načítají při startu dev serveru – po změně .env.local vždy znovu spusť `npm run dev`.
// DŮLEŽITÉ: Nepadáme při importu modulu — jinak nejde otevřít ani /admin bez .env.

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return isSupabaseEnvComplete();
}

/**
 * Vrací singleton klienta. Vyhodí srozumitelnou chybu, pokud chybí env (volat až v handleru / po kontrole).
 */
export function getSupabase(): SupabaseClient {
  const supabaseUrl = getSupabaseUrlFromEnv();
  const supabaseAnonKey = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!supabaseUrl || !supabaseAnonKey) {
    console.warn("[setrik-supabase] missing_env");
    throw new Error(
      "Supabase není nakonfigurován: v kořeni projektu vytvoř soubor .env.local s NEXT_PUBLIC_SUPABASE_URL a NEXT_PUBLIC_SUPABASE_ANON_KEY (nebo NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY). Ulož soubor a znovu spusť npm run dev.",
    );
  }
  if (!client) {
    client = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        fetch: createResilientFetch(4_000),
      },
    });
    const safeHost = (() => {
      try {
        return new URL(supabaseUrl).host;
      } catch {
        return "invalid_url";
      }
    })();
    console.info(`[setrik-supabase] init ok host=${safeHost}`);
  }
  return client;
}
