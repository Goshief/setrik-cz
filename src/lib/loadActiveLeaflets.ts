import type { SupabaseClient } from "@supabase/supabase-js";
import { ACTIVE_LEAFLET_READ_LIMIT, resolveActiveLeaflets, type ActiveLeaflet } from "@/lib/activeLeaflet";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

export type ActiveLeafletsLoadResult = { leaflets: ActiveLeaflet[]; unavailable: boolean };

export async function loadActiveLeaflets(options: { limit?: number; todayYmd?: string; client?: SupabaseClient } = {}): Promise<ActiveLeafletsLoadResult> {
  const limit = Math.max(0, Math.min(ACTIVE_LEAFLET_READ_LIMIT, Math.trunc(options.limit ?? ACTIVE_LEAFLET_READ_LIMIT)));
  if (limit === 0) return { leaflets: [], unavailable: false };
  let client: SupabaseClient;
  try { client = options.client ?? createPublicSupabaseClient(); }
  catch { return { leaflets: [], unavailable: true }; }
  try {
    const { data, error } = await client.rpc("get_active_leaflet_documents");
    if (error || !Array.isArray(data)) return { leaflets: [], unavailable: true };
    return { leaflets: resolveActiveLeaflets(data, options.todayYmd ?? todayYmdInPrague(), limit), unavailable: false };
  } catch {
    return { leaflets: [], unavailable: true };
  }
}
