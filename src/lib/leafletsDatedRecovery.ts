import data from "@/data/leafletsSnapshot20260920.json";
import { resolveActiveLeaflets, type ActiveLeaflet } from "@/lib/activeLeaflet";

/** Dated leaflet metadata for a restricted public API. Never display expired PDFs. */
export const LEAFLETS_SNAPSHOT_AS_OF = data.snapshotAsOf;
export function getDatedRecoveryLeaflets(todayYmd: string, limit = 8): ActiveLeaflet[] {
  if (todayYmd < data.snapshotAsOf) return [];
  // Covers are served through restricted Supabase Storage; show an honest
  // retailer placeholder rather than a broken image in degraded mode.
  const rows = data.leaflets.map((item) => ({
    ...item,
    has_stored_document: false,
    coverHref: null,
  }));
  return resolveActiveLeaflets(rows, todayYmd, limit).map((leaflet) => ({ ...leaflet, coverHref: null }));
}
