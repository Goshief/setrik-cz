import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type ActiveLeaflet,
  isLeafletDocumentId,
  resolveActiveLeaflets,
  toPublicActiveLeaflet,
} from "@/lib/activeLeaflet";
import { attachLeafletExpiry } from "@/lib/leafletExpiry";
import { attachLeafletFreshness } from "@/lib/leafletNewness";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

export type ActiveLeafletDetailLoadResult =
  | { kind: "ok"; leaflet: ActiveLeaflet }
  | { kind: "not_found" }
  | { kind: "unavailable" };

/**
 * Loads one currently public leaflet only through the safe single-document RPC.
 * Storage internals remain server-private and are not part of the returned DTO.
 */
export async function loadActiveLeafletDetail(
  id: string,
  options: {
    todayYmd?: string;
    nowMs?: number;
    client?: SupabaseClient;
  } = {},
): Promise<ActiveLeafletDetailLoadResult> {
  if (!isLeafletDocumentId(id)) return { kind: "not_found" };

  let client: SupabaseClient;
  try {
    client = options.client ?? createPublicSupabaseClient();
  } catch {
    return { kind: "unavailable" };
  }

  try {
    const { data, error } = await client.rpc("get_active_leaflet_document", {
      p_id: id,
    });
    if (error) return { kind: "unavailable" };
    if (!Array.isArray(data) || data.length === 0) return { kind: "not_found" };

    const todayYmd = options.todayYmd ?? todayYmdInPrague();
    const [document] = resolveActiveLeaflets(data, todayYmd, 1);
    if (!document || document.id !== id) return { kind: "not_found" };

    const nowMs = options.nowMs ?? Date.now();
    const publicLeaflet = toPublicActiveLeaflet(document);
    const withFreshness = attachLeafletFreshness(publicLeaflet, document, nowMs);
    return {
      kind: "ok",
      leaflet: attachLeafletExpiry(withFreshness, todayYmd),
    };
  } catch {
    return { kind: "unavailable" };
  }
}
