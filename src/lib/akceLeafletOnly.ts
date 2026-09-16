import type { OfferRow } from "@/lib/offerDisplay";
import { normalizeDatabaseOfferId } from "@/lib/offerId";
import { enrichOffersWithCardImageUrls } from "@/lib/mapOfferToProductCard";
import {
  filterAndPaginateAkceOffers,
  loadAkceOffersPage,
  prepareAkcePublicOffers,
  type AkceFilters,
  type AkceOffersPageResult,
} from "@/lib/akceOffersPage";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";
import { recoveryOfferRows } from "@/lib/recoveryCatalogRuntime";

const READ_CHUNK_SIZE = 1000;
const PUBLIC_READ_TIMEOUT_MS = 45_000;

const AKCE_VISIBLE_SELECT = [
  "id", "store_id", "extracted_name", "normalized_name", "product_family_key",
  "comparable_group_key", "price_total", "price_corrected_total", "price_standard",
  "price_after_sale", "price_with_loyalty_card", "has_loyalty_card_price",
  "price_public_blocked", "price_anomaly_flag", "price_anomaly_severity", "promo_type",
  "brand", "brand_type", "category", "subcategory", "subcategory_canonical",
  "pack_qty", "pack_unit", "pack_unit_qty", "unit_base", "unit_base_qty",
  "multipack_count", "multipack_item_qty", "multipack_total_base_qty",
  "valid_from", "valid_to", "is_active_today", "is_future",
  "unit_price_value", "unit_price_unit", "image_url", "candidate_image_url",
  "approved_image_key", "suggested_image_key", "image_key", "candidate_image_key",
  "primary_image_asset_id", "display_image_source_type", "image_admin_approved",
  "image_shadow_disabled", "image_shadow_review_status", "source_type",
  "review_status", "review_reason",
].join(",");

export function isLeafletOffer(row: Pick<OfferRow, "source_type">): boolean {
  return String(row.source_type ?? "").trim().toLowerCase() === "leaflet";
}

/**
 * Production still labels the public grocery catalog as source_type=test
 * (canonical leaflet rows are currently 0). Prefer leaflet when it exists,
 * otherwise keep /akce populated from the public visible catalog so the
 * prerendered page is not baked empty.
 */
export function shouldFallbackToPublicAkceCatalog(
  leafletPublicOffers: OfferRow[],
): boolean {
  return leafletPublicOffers.length === 0;
}

export function buildLeafletOffersEndpoint(supabaseUrl: string): URL {
  const endpoint = new URL("/rest/v1/rpc/get_active_leaflet_offers", supabaseUrl);
  endpoint.searchParams.set("select", AKCE_VISIBLE_SELECT);
  endpoint.searchParams.set("limit", String(READ_CHUNK_SIZE));
  return endpoint;
}

async function fetchAllLeafletOffers(signal: AbortSignal): Promise<OfferRow[]> {
  const supabaseUrl = getSupabaseUrlFromEnv();
  const publishableKey = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!supabaseUrl || !publishableKey) {
    throw new Error("Chybí veřejná konfigurace Supabase.");
  }

  const response = await fetch(buildLeafletOffersEndpoint(supabaseUrl), {
    method: "GET",
    headers: {
      accept: "application/json",
      apikey: publishableKey,
    },
    cache: "no-store",
    signal,
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Veřejné letákové nabídky nelze načíst (HTTP ${response.status})${detail ? `: ${detail.slice(0, 240)}` : ""}`,
    );
  }

  const data = (await response.json()) as unknown[];
  return data
    .map((row) => {
      const record = row as Record<string, unknown>;
      return {
        ...record,
        id: normalizeDatabaseOfferId(record.id),
      } as unknown as OfferRow;
    })
    .filter(isLeafletOffer);
}

export async function loadLeafletAkceOffersPage(
  filters: AkceFilters,
  todayYmd = new Date().toISOString().slice(0, 10),
): Promise<AkceOffersPageResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PUBLIC_READ_TIMEOUT_MS);
  let raw: OfferRow[] = [];
  try {
    raw = await fetchAllLeafletOffers(controller.signal);
  } catch {
    raw = [];
  } finally {
    clearTimeout(timeout);
  }

  if (raw.length === 0) {
    raw = recoveryOfferRows().filter(isLeafletOffer);
  }

  const prepared = prepareAkcePublicOffers(raw, todayYmd);
  if (shouldFallbackToPublicAkceCatalog(prepared.offers)) {
    return loadAkceOffersPage(filters, todayYmd);
  }

  const result = filterAndPaginateAkceOffers(
    prepared.offers,
    filters,
    todayYmd,
    prepared.dataAsOfYmd,
  );

  return {
    ...result,
    offers: enrichOffersWithCardImageUrls(result.offers),
  };
}
