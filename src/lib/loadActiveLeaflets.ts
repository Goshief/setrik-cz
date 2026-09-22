import type { SupabaseClient } from "@supabase/supabase-js";
import { getDatedRecoveryLeaflets } from "@/lib/leafletsDatedRecovery";
import { ACTIVE_LEAFLET_READ_LIMIT, resolveActiveLeaflets, type ActiveLeaflet } from "@/lib/activeLeaflet";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { getR2ActiveLeaflets, hasR2LeafletManifest } from "@/lib/leafletsR2Catalog";

export type ActiveLeafletsLoadResult = { leaflets: ActiveLeaflet[]; unavailable: boolean };

const LEAFLET_COLUMNS = "id,retailer_id,filename,source_url,valid_from,valid_to,page_count,created_at,storage_bucket,storage_path,processing_status";

export async function loadActiveLeaflets(options: { limit?: number; todayYmd?: string; client?: SupabaseClient } = {}): Promise<ActiveLeafletsLoadResult> {
  const limit = Math.max(0, Math.min(ACTIVE_LEAFLET_READ_LIMIT, Math.trunc(options.limit ?? ACTIVE_LEAFLET_READ_LIMIT)));
  if (limit === 0) return { leaflets: [], unavailable: false };
  const todayYmd = options.todayYmd ?? todayYmdInPrague();
  // After the verified R2 export is committed, public catalogue reads are
  // manifest-only and never query Supabase. Injected clients still exercise
  // the existing loader contract in tests.
  if (!options.client && hasR2LeafletManifest()) {
    return { leaflets: getR2ActiveLeaflets(todayYmd, limit), unavailable: false };
  }
  const recovery = (): ActiveLeafletsLoadResult => {
    // An explicitly injected test client must keep its error contract.
    if (options.client) return { leaflets: [], unavailable: true };
    const leaflets = getDatedRecoveryLeaflets(todayYmd, limit);
    return { leaflets, unavailable: leaflets.length === 0 };
  };
  let client: SupabaseClient;
  try { client = options.client ?? createPublicSupabaseClient(); }
  catch { return recovery(); }

  try {
    const { data, error } = await client.rpc("get_active_leaflet_documents");
    if (!error && Array.isArray(data)) {
      return { leaflets: resolveActiveLeaflets(data, todayYmd, limit), unavailable: false };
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

    if (error || !Array.isArray(data)) return recovery();
    const normalized = data.map((row) => ({ ...row, has_stored_document: true }));
    return { leaflets: resolveActiveLeaflets(normalized, todayYmd, limit), unavailable: false };
  } catch {
    return recovery();
  }
}
