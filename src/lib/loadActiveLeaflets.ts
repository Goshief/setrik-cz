import type { SupabaseClient } from "@supabase/supabase-js";
import { getDatedRecoveryLeaflets } from "@/lib/leafletsDatedRecovery";
import { ACTIVE_LEAFLET_READ_LIMIT, resolveActiveLeaflets, type ActiveLeaflet } from "@/lib/activeLeaflet";
import { missingOfficialRetailers } from "@/lib/officialLeafletCatalog";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { syncOfficialLeaflets } from "@/lib/syncOfficialLeaflets";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export type ActiveLeafletsLoadResult = { leaflets: ActiveLeaflet[]; unavailable: boolean };

const LEAFLET_COLUMNS = "id,retailer_id,filename,source_url,valid_from,valid_to,page_count,created_at,storage_bucket,storage_path,processing_status";

async function readViewerLeafletRows(client: SupabaseClient, todayYmd: string): Promise<unknown[]> {
  // The legacy RPC only returns PDF storage paths. Penny uses an official viewer.
  try {
    const {data,error} = await client.from("leaflet_documents").select(LEAFLET_COLUMNS)
      .eq("retailer_id","penny").like("storage_path","%.html")
      .lte("valid_from",todayYmd).gte("valid_to",todayYmd)
      .not("processing_status","in","(failed,error,rejected,cancelled,canceled,draft,archived)")
      .order("created_at",{ascending:false}).limit(4);
    return !error && Array.isArray(data) ? data.map(row => ({...row,has_stored_document:false})) : [];
  } catch { return []; }
}

async function readActiveLeafletRows(client: SupabaseClient, todayYmd: string): Promise<unknown[] | null> {
  try {
    const { data, error } = await client.rpc("get_active_leaflet_documents");
    if (!error && Array.isArray(data)) return [...data, ...await readViewerLeafletRows(client,todayYmd)];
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
    if (error || !Array.isArray(data)) return null;
    return data.map((row) => ({ ...row, has_stored_document: !String(row.storage_path ?? "").endsWith(".html") }));
  } catch {
    return null;
  }
}

export async function loadActiveLeaflets(options: { limit?: number; todayYmd?: string; client?: SupabaseClient } = {}): Promise<ActiveLeafletsLoadResult> {
  const limit = Math.max(0, Math.min(ACTIVE_LEAFLET_READ_LIMIT, Math.trunc(options.limit ?? ACTIVE_LEAFLET_READ_LIMIT)));
  if (limit === 0) return { leaflets: [], unavailable: false };
  const todayYmd = options.todayYmd ?? todayYmdInPrague();
  const recovery = (): ActiveLeafletsLoadResult => {
    // An explicitly injected test client must keep its error contract.
    if (options.client) return { leaflets: [], unavailable: true };
    const leaflets = getDatedRecoveryLeaflets(todayYmd, limit);
    return { leaflets, unavailable: leaflets.length === 0 };
  };
  let client: SupabaseClient;
  // This loader runs only in server pages/API routes. Publication and Penny's
  // bounded viewer read require the server role; anonymous writes stay denied.
  try { client = options.client ?? getSupabaseAdmin(); }
  catch { return recovery(); }

  let rows = await readActiveLeafletRows(client, todayYmd);
  if (!rows) return recovery();

  // The stored catalog expires every week. Refresh the official current PDFs
  // once a required retailer is missing, then read again. Injected test clients
  // stay read-only.
  if (!options.client) {
    const missing = missingOfficialRetailers(resolveActiveLeaflets(rows, todayYmd, ACTIVE_LEAFLET_READ_LIMIT).map((leaflet) => leaflet.retailerId));
    if (missing.length > 0) {
      try {
        const inserted = await syncOfficialLeaflets({ todayYmd, missingRetailers: missing, client });
        if (inserted > 0) {
          const refreshed = await readActiveLeafletRows(client, todayYmd);
          if (refreshed) rows = refreshed;
        }
      } catch (error) {
        console.warn("[letaky] official leaflet sync failed:", error instanceof Error ? error.message : "unknown");
      }
    }
  }

  return { leaflets: resolveActiveLeaflets(rows, todayYmd, limit), unavailable: false };
}
