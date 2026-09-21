import { getSupabaseAdmin } from "./supabaseAdmin";
import type { OfferRow } from "./offerDisplay";
import { parseOfferId, type OfferId } from "./offerId";

export type OfferPriceStats = {
  min: number;
  max: number;
  avg: number;
  count: number;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function aggregatePrices(rows: { price_total: unknown }[] | null): OfferPriceStats | null {
  if (!rows?.length) return null;
  const nums = rows
    .map((r) => Number(r.price_total))
    .filter((x) => Number.isFinite(x));
  if (!nums.length) return null;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  return {
    min: round2(min),
    max: round2(max),
    avg: round2(avg),
    count: nums.length,
  };
}

type Group =
  | { kind: "cg"; storeId: string; compKey: string; offerIds: OfferId[] }
  | { kind: "raw"; rawId: OfferId; offerIds: OfferId[] };

/**
 * Načte agregované min/max/průměr z `offer_price_snapshots` pro nabídky na přehled.
 * Seskupuje podle (store_id, comparable_group_key), jinak podle offers_raw_id.
 * Když tabulka neexistuje nebo je prázdná, vrátí prázdnou mapu (fallback v mapOfferToProductCard).
 */
export async function fetchOfferPriceStatsBatch(
  offers: OfferRow[],
): Promise<Map<string, OfferPriceStats>> {
  const out = new Map<string, OfferPriceStats>();
  if (offers.length === 0) return out;

  const supabase = getSupabaseAdmin();
  const probe = await supabase.from("offer_price_snapshots").select("id").limit(1);
  if (probe.error) {
    const msg = probe.error.message ?? "";
    if (
      msg.includes("offer_price_snapshots") ||
      msg.includes("schema cache") ||
      msg.includes("does not exist")
    ) {
      return out;
    }
  }

  const groups = new Map<string, Group>();

  for (const o of offers) {
    const oid = parseOfferId(o.id);
    const sid =
      o.store_id != null && String(o.store_id).trim() !== ""
        ? String(o.store_id)
        : null;
    const cgkRaw = o.comparable_group_key;
    const cgk =
      cgkRaw != null && String(cgkRaw).trim() !== ""
        ? String(cgkRaw)
        : null;

    if (sid && cgk) {
      const gkey = `cg:${sid}:${cgk}`;
      let g = groups.get(gkey);
      if (!g || g.kind !== "cg") {
        g = { kind: "cg", storeId: sid, compKey: cgk, offerIds: [] };
        groups.set(gkey, g);
      }
      g.offerIds.push(oid);
    } else {
      const gkey = `raw:${oid}`;
      groups.set(gkey, { kind: "raw", rawId: oid, offerIds: [oid] });
    }
  }

  for (const g of groups.values()) {
    let rows: { price_total: unknown }[] | null = null;

    if (g.kind === "cg") {
      const { data, error } = await supabase
        .from("offer_price_snapshots")
        .select("price_total")
        .eq("store_id", g.storeId)
        .eq("comparable_group_key", g.compKey);

      if (error) {
        console.warn(
          "[fetchOfferPriceStatsBatch] comparable_group:",
          error.message,
        );
        continue;
      }
      rows = data;
    } else {
      const q = supabase
        .from("offer_price_snapshots")
        .select("price_total")
        .eq("offers_raw_id", g.rawId);

      const { data, error } = await q;
      if (error) {
        console.warn("[fetchOfferPriceStatsBatch] offers_raw_id:", error.message);
        continue;
      }
      rows = data;
    }

    const stats = aggregatePrices(rows);
    if (!stats) continue;
    for (const oid of g.offerIds) {
      out.set(oid, stats);
    }
  }

  return out;
}
