/**
 * Jednotné čtení Supabase proměnných.
 *
 * Veřejná project URL a publishable key nejsou tajemství; Supabase je navrhuje
 * pro použití ve frontend bundle. Žádný hardcoded fallback na vyčerpaný projekt
 * qeemacnpokbklmmyidet — ten projekt nesmí dostávat aplikační provoz.
 */

import { isStoppedSupabaseUrl } from "@/lib/productionTrafficStop";

function trimEnv(v: string | undefined): string | undefined {
  if (v == null || v === "") return undefined;
  const t = v.trim();
  return t === "" ? undefined : t;
}

function usableUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  if (isStoppedSupabaseUrl(url)) return undefined;
  return url;
}

/** Project URL z Settings → API (Project URL). */
export function getSupabaseUrlFromEnv(): string | undefined {
  return usableUrl(
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_URL) ??
      trimEnv(process.env.SUPABASE_URL),
  );
}

/**
 * Anon JWT nebo publishable klíč. Preferuje env. Service-role key se zde
 * nikdy nepoužívá. Klíč bez použitelné URL se nevrací, aby nevznikl klient
 * proti zastavenému projektu.
 */
export function getSupabaseAnonOrPublishableKeyFromEnv(): string | undefined {
  if (!getSupabaseUrlFromEnv()) return undefined;
  return (
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ??
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY)
  );
}

/** Server-only klíč pro chráněné administrační operace. Nikdy se neexportuje do klienta. */
export function getSupabaseServiceRoleKeyFromEnv(): string | undefined {
  if (!getSupabaseUrlFromEnv()) return undefined;
  return trimEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function isSupabaseEnvComplete(): boolean {
  return Boolean(
    getSupabaseUrlFromEnv() && getSupabaseAnonOrPublishableKeyFromEnv(),
  );
}
