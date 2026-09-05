import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ACTIVE_LEAFLET_READ_LIMIT,
  type ActiveLeaflet,
  resolveActiveLeaflets,
  toPublicActiveLeaflet,
} from "@/lib/activeLeaflet";
import { attachLeafletExpiry } from "@/lib/leafletExpiry";
import { attachLeafletFreshness } from "@/lib/leafletNewness";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

export type ActiveLeafletsLoadResult = {
  leaflets: ActiveLeaflet[];
  unavailable: boolean;
};

function normalizeLimit(value: number | undefined): number {
  if (value == null) return ACTIVE_LEAFLET_READ_LIMIT;
  if (!Number.isFinite(value)) return ACTIVE_LEAFLET_READ_LIMIT;
  return Math.max(0, Math.min(ACTIVE_LEAFLET_READ_LIMIT, Math.trunc(value)));
}

/**
 * Loads the public leaflet catalog only through the safe RPC layer.
 * No direct SELECT from leaflet_documents is allowed here.
 */
export async function loadActiveLeaflets(
  options: {
    limit?: number;
    todayYmd?: string;
    nowMs?: number;
    client?: SupabaseClient;
  } = {},
): Promise<ActiveLeafletsLoadResult> {
  const limit = normalizeLimit(options.limit);
  if (limit === 0) return { leaflets: [], unavailable: false };

  let client: SupabaseClient;
  try {
    client = options.client ?? createPublicSupabaseClient();
  } catch {
    return { leaflets: [], unavailable: true };
  }

  try {
    const { data, error } = await client.rpc("get_active_leaflet_documents");
    if (error || !Array.isArray(data)) {
      return { leaflets: [], unavailable: true };
    }

    const todayYmd = options.todayYmd ?? todayYmdInPrague();
    const documents = resolveActiveLeaflets(data, todayYmd, limit);
    const nowMs = options.nowMs ?? Date.now();
    return {
      leaflets: documents.map((document) => {
        const publicLeaflet = toPublicActiveLeaflet(document);
        const withFreshness = attachLeafletFreshness(publicLeaflet, document, nowMs);
        return attachLeafletExpiry(withFreshness, todayYmd);
      }),
      unavailable: false,
    };
  } catch {
    return { leaflets: [], unavailable: true };
  }
}
