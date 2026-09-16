import type { SupabaseClient } from "@supabase/supabase-js";
import { ACTIVE_LEAFLET_READ_LIMIT, resolveActiveLeaflets, type ActiveLeaflet } from "@/lib/activeLeaflet";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { recoveryLeafletDocuments } from "@/lib/recoveryCatalogRuntime";

export type ActiveLeafletsLoadResult = { leaflets: ActiveLeaflet[]; unavailable: boolean };

const LEAFLET_COLUMNS = "id,retailer_id,filename,source_url,valid_from,valid_to,page_count,created_at,storage_bucket,storage_path,processing_status";

export async function loadActiveLeaflets(options: { limit?: number; todayYmd?: string; client?: SupabaseClient } = {}): Promise<ActiveLeafletsLoadResult> {
  const limit = Math.max(0, Math.min(ACTIVE_LEAFLET_READ_LIMIT, Math.trunc(options.limit ?? ACTIVE_LEAFLET_READ_LIMIT)));
  if (limit === 0) return { leaflets: [], unavailable: false };
  let client: SupabaseClient;
  try { client = options.client ?? createPublicSupabaseClient(); }
  catch { return bundledRecoveryLeaflets(options.todayYmd ?? todayYmdInPrague(), limit, true); }

  const todayYmd = options.todayYmd ?? todayYmdInPrague();

  try {
    const { data, error } = await client.rpc("get_active_leaflet_documents");
    if (!error && Array.isArray(data) && data.length > 0) {
      const leaflets = resolveActiveLeaflets(data, todayYmd, limit);
      if (leaflets.length > 0) return { leaflets, unavailable: false };
    }
  } catch {}

  // Production safety net: if the RPC is temporarily broken after a schema change,
  // read the exact active-document fields directly instead of taking the whole
  // homepage leaflet section offline.
  try {
    const { data, error } = await client
      .from("leaflet_documents")
      .select(LEAFLET_COLUMNS)
      .lte("valid_from", todayYmd)
      .gte("valid_to", todayYmd)
      .not("storage_path", "is", null)
      .neq("storage_path", "")
      .not("processing_status", "in", "(failed,error,rejected,cancelled)")
      .order("created_at", { ascending: false })
      .limit(ACTIVE_LEAFLET_READ_LIMIT);

    if (error || !Array.isArray(data)) {
      const recovered = await readLeafletsWithAdmin(todayYmd, limit);
      if (recovered) return recovered;
      return bundledRecoveryLeaflets(todayYmd, limit, error != null);
    }
    const normalized = data.map((row) => ({ ...row, has_stored_document: true }));
    const leaflets = resolveActiveLeaflets(normalized, todayYmd, limit);
    if (leaflets.length > 0) return { leaflets, unavailable: false };
    return bundledRecoveryLeaflets(todayYmd, limit, false);
  } catch {
    const recovered = await readLeafletsWithAdmin(todayYmd, limit);
    if (recovered) return recovered;
    return bundledRecoveryLeaflets(todayYmd, limit, true);
  }
}

async function readLeafletsWithAdmin(
  todayYmd: string,
  limit: number,
): Promise<ActiveLeafletsLoadResult | null> {
  if (limit === 0) return { leaflets: [], unavailable: false };
  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from("leaflet_documents")
      .select(LEAFLET_COLUMNS)
      .lte("valid_from", todayYmd)
      .gte("valid_to", todayYmd)
      .not("storage_path", "is", null)
      .neq("storage_path", "")
      .order("created_at", { ascending: false })
      .limit(ACTIVE_LEAFLET_READ_LIMIT);
    if (error || !Array.isArray(data)) return null;
    const normalized = data.map((row) => ({ ...row, has_stored_document: true }));
    const leaflets = resolveActiveLeaflets(normalized, todayYmd, limit);
    if (leaflets.length === 0) return bundledRecoveryLeaflets(todayYmd, limit, false);
    return { leaflets, unavailable: false };
  } catch {
    return null;
  }
}

function bundledRecoveryLeaflets(
  todayYmd: string,
  limit: number,
  unavailableIfEmpty: boolean,
): ActiveLeafletsLoadResult {
  const leaflets = resolveActiveLeaflets(
    recoveryLeafletDocuments(),
    todayYmd,
    limit,
  );
  if (leaflets.length > 0) return { leaflets, unavailable: false };
  return { leaflets: [], unavailable: unavailableIfEmpty };
}
