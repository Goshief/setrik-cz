/**
 * PostgREST / Supabase chyby často nejsou `instanceof Error` → String(e) = "[object Object]".
 */
export function formatSupabaseError(error: unknown): string {
  if (error == null) return String(error);
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;

  if (typeof error === "object") {
    const o = error as Record<string, unknown>;
    const msg = o.message;
    const code = o.code;
    const details = o.details;
    const hint = o.hint;

    const parts: string[] = [];
    if (typeof msg === "string" && msg.length > 0) parts.push(msg);
    if (typeof code === "string" && code.length > 0) parts.push(`code: ${code}`);
    if (typeof details === "string" && details.length > 0)
      parts.push(`details: ${details}`);
    if (typeof hint === "string" && hint.length > 0) parts.push(`hint: ${hint}`);

    if (parts.length > 0) return parts.join(" · ");

    try {
      return JSON.stringify(error);
    } catch {
      return Object.prototype.toString.call(error);
    }
  }

  return String(error);
}
