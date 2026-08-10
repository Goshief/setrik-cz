import { NextResponse } from "next/server";
import { formatSupabaseError } from "@/lib/formatSupabaseError";
import { getRecentImportsWithCounts } from "@/lib/importHistory";
import { requireAdminApi } from "@/lib/admin-guard";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseUrlFromEnv } from "@/lib/supabaseEnv";

/**
 * GET /api/import/last
 * Poslední importy + počty řádků (raw / karanténa).
 *
 * Přístup:
 * - admin session cookie
 * - nebo IMPORT_SECRET + hlavička x-import-secret
 */
export async function GET(request: Request) {
  const secret = process.env.IMPORT_SECRET;
  const header = request.headers.get("x-import-secret");
  const secretOk = Boolean(secret && header === secret);

  let queryClient: SupabaseClient;

  if (secretOk) {
    const url = getSupabaseUrlFromEnv();
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Server import client is not configured" },
        { status: 503 },
      );
    }
    queryClient = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } else {
    const guard = await requireAdminApi("/admin/last-import");
    if (!guard.ok) return guard.response;
    queryClient = guard.supabase;
  }

  try {
    const imports = await getRecentImportsWithCounts(15, queryClient);

    return NextResponse.json({ imports });
  } catch (e) {
    const message = formatSupabaseError(e);
    console.error(e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
