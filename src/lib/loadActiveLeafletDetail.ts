import type { SupabaseClient } from "@supabase/supabase-js";
import { parseActiveLeaflet, type ActiveLeaflet, isLeafletDocumentId } from "@/lib/activeLeaflet";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

export type ActiveLeafletDetailResult =
  | { kind: "ok"; leaflet: ActiveLeaflet }
  | { kind: "not_found" }
  | { kind: "unavailable" };

export async function loadActiveLeafletDetail(id: string, options: { todayYmd?: string; client?: SupabaseClient } = {}): Promise<ActiveLeafletDetailResult> {
  if (!isLeafletDocumentId(id)) return { kind: "not_found" };
  let client: SupabaseClient;
  try { client = options.client ?? createPublicSupabaseClient(); }
  catch { return { kind: "unavailable" }; }
  try {
    const { data, error } = await client.rpc("get_active_leaflet_document", { p_id: id });
    if (error) return { kind: "unavailable" };
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return { kind: "not_found" };
    const leaflet = parseActiveLeaflet(row, options.todayYmd ?? todayYmdInPrague());
    if (!leaflet || leaflet.id !== id) return { kind: "not_found" };
    const { createdAt: _createdAt, ...publicLeaflet } = leaflet;
    return { kind: "ok", leaflet: publicLeaflet };
  } catch {
    return { kind: "unavailable" };
  }
}
