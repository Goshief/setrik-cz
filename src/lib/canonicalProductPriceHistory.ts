import type { PriceHistorySnapshot } from "@/lib/offerPriceHistory";
import { parseOfferId } from "@/lib/offerId";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type CanonicalHistoryRow = {
  offers_raw_id: string | number;
  import_id?: string | number | null;
  store_id?: string | number | null;
  product_id?: string | null;
  price_total: unknown;
  created_at?: string | null;
  currency?: string | null;
};

function textOrNull(value: unknown): string | null {
  const text = String(value ?? "").trim();
  return text === "" ? null : text;
}

function trackedPrice(value: unknown): number | null {
  const price = Number(value);
  return Number.isFinite(price) && price > 0 ? price : null;
}

export function mapCanonicalProductHistoryRows(
  productId: string,
  rows: CanonicalHistoryRow[],
): PriceHistorySnapshot[] {
  return rows
    .map((row): PriceHistorySnapshot | null => {
      const price = trackedPrice(row.price_total);
      if (price == null) return null;
      return {
        offersRawId: String(row.offers_raw_id),
        importId: textOrNull(row.import_id),
        storeId: textOrNull(row.store_id),
        entityKey: `product:${productId}`,
        // PriceHistorySnapshot predates canonical product IDs. "raw" here means
        // the entity key is supplied directly by this canonical loader rather
        // than reconstructed from a legacy family/comparison key.
        entityType: "raw",
        capturedAt: textOrNull(row.created_at),
        currency: textOrNull(row.currency),
        trackedPrice: price,
        metric: "effective_price",
      };
    })
    .filter((row): row is PriceHistorySnapshot => row != null)
    .sort((a, b) => {
      const time = (a.capturedAt ?? "").localeCompare(b.capturedAt ?? "");
      return time || a.offersRawId.localeCompare(b.offersRawId, "cs", { numeric: true });
    });
}

/**
 * Loads history by the canonical `product_id` already stored on
 * `offer_price_snapshots`. This is the authoritative product-detail history:
 * it crosses retailers but never broadens to a comparison group.
 *
 * Returns null only when the seed offer has no canonical product linkage yet,
 * allowing the caller to use the conservative legacy fallback.
 */
export async function fetchCanonicalProductPriceHistoryByOfferId(
  offerId: string,
): Promise<PriceHistorySnapshot[] | null> {
  const canonicalOfferId = parseOfferId(offerId);
  const supabase = await createServerSupabaseClient();

  const { data: seedRows, error: seedError } = await supabase
    .from("offer_price_snapshots")
    .select("product_id")
    .eq("offers_raw_id", canonicalOfferId)
    .not("product_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(1);
  if (seedError) throw seedError;

  const productId = textOrNull(
    (seedRows?.[0] as { product_id?: unknown } | undefined)?.product_id,
  );
  if (!productId) return null;

  const { data, error } = await supabase
    .from("offer_price_snapshots")
    .select(
      "offers_raw_id, import_id, store_id, product_id, price_total, currency, created_at",
    )
    .eq("product_id", productId)
    .order("created_at", { ascending: true });
  if (error) throw error;

  return mapCanonicalProductHistoryRows(
    productId,
    (data ?? []) as CanonicalHistoryRow[],
  );
}
