/**
 * Presence-only check for the Supabase SSR browser session cookie (including chunks).
 * Does not read cookie values. Safe to use from Next.js middleware.
 */
export function hasSupabaseBrowserSessionCookie(request: {
  headers: { get(name: string): string | null };
}): boolean {
  const raw = request.headers.get("cookie") ?? "";
  return /\bsb-[^=\s;]+-auth-token(?:\.[0-9]+)?=/i.test(raw);
}
