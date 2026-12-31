import {readEvidence,evidenceOffers} from "./catalogEvidence";
import { verifiedFlyerOffers } from "./verifiedFlyerOffers";
import type { OfferRow } from "@/lib/offerDisplay";
import { assertSupabaseServiceRoleJwt } from "@/lib/supabaseAdmin";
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
  getSupabaseServiceRoleKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";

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
 * /akce is a leaflet-only surface. Never substitute test, seed, e-shop, or
 * ordinary catalog rows when no validated leaflet is currently active.
 */
export function shouldFallbackToPublicAkceCatalog(
  _leafletPublicOffers: OfferRow[],
): boolean {
  return false;
}

export function buildLeafletOffersEndpoint(supabaseUrl: string): URL {
  const endpoint = new URL("/rest/v1/rpc/get_active_leaflet_offers", supabaseUrl);
  endpoint.searchParams.set("select", AKCE_VISIBLE_SELECT);
  endpoint.searchParams.set("limit", String(READ_CHUNK_SIZE));
  return endpoint;
}

async function fetchAllLeafletOffers(signal: AbortSignal): Promise<OfferRow[]> {
  const supabaseUrl = getSupabaseUrlFromEnv();
  const serviceRoleKey = getSupabaseServiceRoleKeyFromEnv();
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Chybí serverová konfigurace katalogu Supabase.");
  }

  assertSupabaseServiceRoleJwt(serviceRoleKey);
  const response = await fetch(buildLeafletOffersEndpoint(supabaseUrl), {
    method: "GET",
    headers: {
      accept: "application/json",
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
    cache: "no-store",
    signal,
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Serverové letákové nabídky nelze načíst (HTTP ${response.status})${detail ? `: ${detail.slice(0, 240)}` : ""}`,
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
  todayYmd = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Prague"}).format(new Date()),
): Promise<AkceOffersPageResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PUBLIC_READ_TIMEOUT_MS);
  let raw: OfferRow[];
  try {
    raw = await fetchAllLeafletOffers(controller.signal);
  } finally {
    clearTimeout(timeout);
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


/**
 * Explicit demo catalog for /akce while the project uses test data.
 * Reads offers_raw rather than the leaflet-only RPC; never rewrites source_type,
 * approval state, or validity in the database.
 */
async function loadDemoCatalogSource(todayYmd: string) {
  const supabaseUrl = getSupabaseUrlFromEnv();
  const serviceRoleKey = getSupabaseServiceRoleKeyFromEnv();
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Chybí serverová konfigurace katalogu Supabase.");
  }
  assertSupabaseServiceRoleJwt(serviceRoleKey);
  let evidenceFailed = false;
  const evidence = readEvidence(undefined, () => { evidenceFailed = true; });
  // These six columns are computed by offers_visible and do not exist in offers_raw.
  const computedColumns = new Set([
    "is_active_today", "is_future", "candidate_image_url",
    "suggested_image_key", "image_key", "candidate_image_key",
  ]);
  const rawSelect = AKCE_VISIBLE_SELECT.split(",")
    .filter((column) => !computedColumns.has(column))
    .join(",");
  const endpoint = new URL("/rest/v1/offers_raw", supabaseUrl);
  endpoint.searchParams.set("select", rawSelect + ",leaflet_id");
  endpoint.searchParams.set("valid_to", "gte." + todayYmd);
  endpoint.searchParams.set("source_type", "eq.leaflet");
  endpoint.searchParams.set("order", "id.asc");
  endpoint.searchParams.set("limit", String(READ_CHUNK_SIZE));
  const controller = new AbortController();
  // Keep the raw catalog budget aligned with the public visible-offers read path.
  // A 3.5 s deadline can truncate a multi-page leaflet catalog under load.
  const timeout = setTimeout(() => controller.abort(), PUBLIC_READ_TIMEOUT_MS);
  const raw: OfferRow[] = [];
  let rawFailed = false;
  try {
    for (let offset = 0; ; offset += READ_CHUNK_SIZE) {
      endpoint.searchParams.set("offset", String(offset));
      const response = await fetch(endpoint, {
        headers: {
          accept: "application/json",
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Leaflet catalog unavailable");
      const data = (await response.json()) as Record<string, unknown>[];
      for (const row of data) {
        raw.push({ ...row, id: normalizeDatabaseOfferId(row.id) } as unknown as OfferRow);
      }
      if (data.length < READ_CHUNK_SIZE) break;
    }
  } catch {
    rawFailed = true;
    raw.length = 0;
    console.warn("Leaflet raw catalog unavailable");
  } finally {
    clearTimeout(timeout);
  }
  const rows = await evidence;
  // Legacy accepts review_status=ok test fixtures; QA-blocked records, internal
  // E2E fixtures, invalid prices and expired deals remain excluded.
  const prepared = prepareAkcePublicOffers(raw, todayYmd, "legacy");
  const known=[...prepared.offers,...verifiedFlyerOffers(todayYmd,prepared.offers)];
  const additions=evidenceOffers(rows,todayYmd,[...raw,...known]);
  if ((rawFailed || evidenceFailed) && !known.length && !additions.length) {
    throw new Error("Catalog sources unavailable");
  }
  return { rows: [...known, ...additions], dataAsOfYmd: prepared.dataAsOfYmd, partial: rawFailed || evidenceFailed };
}

export async function loadDemoAkceOffersPage(
  filters: AkceFilters,
  todayYmd = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Prague"}).format(new Date()),
): Promise<AkceOffersPageResult & { partial?: boolean }> {
  const source = await loadDemoCatalogSource(todayYmd);
  const result = filterAndPaginateAkceOffers(source.rows, filters, todayYmd, source.dataAsOfYmd);
  return {
    ...result,
    ...(source.partial ? { partial: true } : {}),
    offers: enrichOffersWithCardImageUrls(result.offers),
  };
}

/** One source read, all eligible catalog pages, without image enrichment. */
export async function loadAllDemoSeoOffers(todayYmd: string): Promise<OfferRow[]> {
  const source = await loadDemoCatalogSource(todayYmd);
  if (source.partial) throw new Error("Incomplete SEO catalog source");
  const filters: AkceFilters = { q: "", store: "", category: "", validity: "", promo: "", loyaltyOnly: false, minPrice: null, maxPrice: null, sort: "recommended", page: 1 };
  const first = filterAndPaginateAkceOffers(source.rows, filters, todayYmd, source.dataAsOfYmd);
  const offers = [...first.offers];
  for (let page = 2; page <= first.totalPages; page++) {
    offers.push(...filterAndPaginateAkceOffers(source.rows, { ...filters, page }, todayYmd, source.dataAsOfYmd).offers);
  }
  if (offers.length !== first.total) throw new Error("Incomplete SEO catalog pagination");
  return offers;
}
