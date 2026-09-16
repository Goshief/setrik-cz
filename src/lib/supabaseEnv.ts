/**
 * Jednotné čtení Supabase proměnných.
 *
 * Veřejná project URL a publishable key nejsou tajemství; Supabase je navrhuje
 * pro použití ve frontend bundle. Proto má produkce bezpečný fallback, aby
 * statický prerender na Cloudflare nikdy nespadl jen kvůli chybějícímu CI env.
 * Server-only service role key fallback NEMÁ a nikdy nesmí být v klientském kódu.
 */

import {
  RECOVERED_SUPABASE_PUBLISHABLE_KEY,
  RECOVERED_SUPABASE_URL,
} from "@/lib/recoveredProject";

const DEFAULT_PUBLIC_SUPABASE_URL = RECOVERED_SUPABASE_URL;
const DEFAULT_PUBLIC_SUPABASE_PUBLISHABLE_KEY =
  RECOVERED_SUPABASE_PUBLISHABLE_KEY;

function trimEnv(v: string | undefined): string | undefined {
  if (v == null || v === "") return undefined;
  const t = v.trim();
  return t === "" ? undefined : t;
}

/** Project URL z Settings → API (Project URL). */
export function getSupabaseUrlFromEnv(): string | undefined {
  return (
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_URL) ??
    trimEnv(process.env.SUPABASE_URL) ??
    DEFAULT_PUBLIC_SUPABASE_URL
  );
}

/**
 * Anon JWT nebo publishable klíč. Preferuje env, jinak veřejný produkční
 * publishable fallback. Service-role key se zde nikdy nepoužívá.
 */
export function getSupabaseAnonOrPublishableKeyFromEnv(): string | undefined {
  return (
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ??
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY) ??
    DEFAULT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
}

/** Server-only klíč pro chráněné administrační operace. Nikdy se neexportuje do klienta. */
export function getSupabaseServiceRoleKeyFromEnv(): string | undefined {
  return trimEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function isSupabaseEnvComplete(): boolean {
  return Boolean(
    getSupabaseUrlFromEnv() && getSupabaseAnonOrPublishableKeyFromEnv(),
  );
}
