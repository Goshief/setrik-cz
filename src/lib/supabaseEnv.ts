/**
 * Jednotné čtení Supabase proměnných (stejná logika jako v dashboardu).
 * Trimuje mezery — častá chyba při kopírování z .env.
 */

function trimEnv(v: string | undefined): string | undefined {
  if (v == null || v === "") return undefined;
  const t = v.trim();
  return t === "" ? undefined : t;
}

/** Project URL z Settings → API (Project URL). */
export function getSupabaseUrlFromEnv(): string | undefined {
  /* Na serveru často stačí jen SUPABASE_URL v .env; klient má v bundle jen NEXT_PUBLIC_*. */
  return (
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_URL) ??
    trimEnv(process.env.SUPABASE_URL)
  );
}

/**
 * Anon JWT nebo publishable klíč (Dashboard často ukazuje jen druhý).
 * Preferuje ANON_KEY, jinak PUBLISHABLE_DEFAULT_KEY.
 */
export function getSupabaseAnonOrPublishableKeyFromEnv(): string | undefined {
  return (
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ??
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY)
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
