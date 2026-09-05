import "server-only";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { todayYmdInPrague } from "@/lib/pragueDate";

export const EXPECTED_LEAFLET_RETAILERS = ["lidl", "kaufland", "billa", "penny", "albert", "tesco", "globus"] as const;
export type LeafletRetailerHealth = { retailerId: string; documentCount: number; latestCreatedAt: string | null; maxValidTo: string | null; activeCount: number; status: "ok" | "stale" | "missing" };
export type LeafletHealthReport = { generatedAt: string; todayYmd: string; activeTotal: number; retailers: LeafletRetailerHealth[]; healthy: boolean };

export async function loadLeafletHealth(): Promise<LeafletHealthReport> {
  const admin = getSupabaseAdmin(); const todayYmd = todayYmdInPrague();
  const { data, error } = await admin.from("leaflet_documents").select("retailer_id,valid_from,valid_to,created_at,processing_status").limit(2000);
  if (error) throw new Error(`leaflet_health_query_failed:${error.message}`);
  const rows = Array.isArray(data) ? data : []; const retailers: LeafletRetailerHealth[] = [];
  for (const retailerId of EXPECTED_LEAFLET_RETAILERS) {
    const own = rows.filter((row) => String(row.retailer_id ?? "").toLowerCase() === retailerId);
    const usable = own.filter((row) => !["failed", "error", "rejected", "cancelled", "canceled"].includes(String(row.processing_status ?? "").toLowerCase()));
    const active = usable.filter((row) => String(row.valid_from ?? "") <= todayYmd && String(row.valid_to ?? "") >= todayYmd);
    const latestCreatedAt = usable.map((row) => String(row.created_at ?? "")).filter(Boolean).sort().at(-1) ?? null;
    const maxValidTo = usable.map((row) => String(row.valid_to ?? "")).filter(Boolean).sort().at(-1) ?? null;
    retailers.push({ retailerId, documentCount: usable.length, latestCreatedAt, maxValidTo, activeCount: active.length, status: usable.length === 0 ? "missing" : active.length > 0 ? "ok" : "stale" });
  }
  const activeTotal = retailers.reduce((sum, row) => sum + row.activeCount, 0);
  return { generatedAt: new Date().toISOString(), todayYmd, activeTotal, retailers, healthy: activeTotal > 0 && retailers.some((row) => row.status === "ok") };
}
