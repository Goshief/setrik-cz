import {
  getOfferPipelineMode,
  type OfferPipelineMode,
} from "@/domain/offers/env";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import { runUserFacingOfferPipeline } from "@/domain/offers/userFacingPipeline";
import { comparableUnitPriceForPrice } from "@/lib/comparableUnitPrice";
import {
  offerMatchesPublicRetailCategory,
  publicRetailCategoryForOffer,
} from "@/domain/offers/publicRetailTaxonomy";
import {
  buildAkceSearchSuggestionOptions,
  normalizeAkceSearchText,
  type AkceSearchSuggestionOption,
} from "@/lib/akceSearchSuggestions";
import { isDbTrue, parseOfferDateYmd, type OfferRow } from "@/lib/offerDisplay";
import { normalizeDatabaseOfferId } from "@/lib/offerId";
import { filterOffersForPublicSearch } from "@/lib/offerInternalTestFilter";
import { enrichOffersWithCardImageUrls } from "@/lib/mapOfferToProductCard";
import { preferLoyaltyRowWhenFlyerPairExists } from "@/lib/mergeFlyerLoyaltyOffers";
import { parsePrice } from "@/lib/parsePrice";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";

export const AKCE_PAGE_SIZE = 24;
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

export const AKCE_SORTS = [
  "recommended",
  "savings_desc",
  "price_asc",
  "unit_price_asc",
  "valid_to_asc",
  "store_asc",
] as const;

export type AkceSort = (typeof AKCE_SORTS)[number];
export type AkceValidity = "" | "ends_today" | "ends_soon";

export type AkceFilters = {
  q: string;
  store: string;
  category: string;
  validity: AkceValidity;
  promo: string;
  loyaltyOnly: boolean;
  minPrice: number | null;
  maxPrice: number | null;
  sort: AkceSort;
  page: number;
};

export type AkceFacetOption = { value: string; label: string };

export type AkceOffersPageResult = {
  offers: OfferRow[];
  total: number;
  page: number;
  totalPages: number;
  pageSize: number;
  dataAsOfYmd: string;
  statusDateYmd: string;
  facets: {
    stores: AkceFacetOption[];
    categories: AkceFacetOption[];
    promos: string[];
  };
  searchSuggestions: AkceSearchSuggestionOption[];
};

type AkceOfferMetrics = {
  price: number;
  savingsKc: number;
  savingsPercent: number;
  unitPrice: number | null;
  validTo: string;
  storeLabel: string;
};

function normalizeSearch(value: unknown): string {
  return normalizeAkceSearchText(value);
}

function idCompareDesc(a: OfferRow, b: OfferRow): number {
  const aId = String(a.id);
  const bId = String(b.id);
  const aNumber = Number(aId);
  const bNumber = Number(bId);
  if (Number.isSafeInteger(aNumber) && Number.isSafeInteger(bNumber)) {
    return bNumber - aNumber;
  }
  return bId.localeCompare(aId, "cs", { numeric: true });
}

function metricsForOffer(
  offer: OfferRow,
  todayYmd: string,
): AkceOfferMetrics | null {
  const resolved = resolveOfferPrice(offer, "shopping", todayYmd);
  if (
    !resolved.isPubliclyUsable ||
    resolved.validityState !== "active" ||
    resolved.effectivePrice == null
  ) {
    return null;
  }

  const savingsKc = resolved.savingsAmount ?? 0;
  const savingsPercent =
    resolved.savingsAmount != null &&
    resolved.referencePrice != null &&
    resolved.referencePrice > 0
      ? Math.round(
          (resolved.savingsAmount / resolved.referencePrice) * 10_000,
        ) / 100
      : 0;

  return {
    price: resolved.effectivePrice,
    savingsKc,
    savingsPercent,
    unitPrice: comparableUnitPriceForPrice(offer, resolved.effectivePrice).value,
    validTo: parseOfferDateYmd(offer.valid_to) ?? "9999-12-31",
    storeLabel: formatStoreDisplayName(offer.store_id),
  };
}

function hasUsableLoyaltyPrice(offer: OfferRow): boolean {
  return (
    isDbTrue(offer.has_loyalty_card_price) &&
    parsePrice(offer.price_with_loyalty_card) != null
  );
}

function addDaysYmd(todayYmd: string, days: number): string {
  const date = new Date(`${todayYmd}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function matchesSearch(
  offer: OfferRow,
  q: string,
  storeLabel: string,
): boolean {
  if (!q) return true;
  const haystack = normalizeSearch(
    [
      offer.extracted_name,
      offer.normalized_name,
      offer.brand,
      offer.category,
      storeLabel,
    ].join(" "),
  );
  return haystack.includes(q);
}

function sortOffers(
  offers: OfferRow[],
  sort: AkceSort,
  metrics: WeakMap<OfferRow, AkceOfferMetrics>,
): OfferRow[] {
  const copy = [...offers];
  copy.sort((a, b) => {
    const aMetrics = metrics.get(a)!;
    const bMetrics = metrics.get(b)!;

    if (sort === "savings_desc") {
      return bMetrics.savingsKc - aMetrics.savingsKc || idCompareDesc(a, b);
    }
    if (sort === "price_asc") {
      return aMetrics.price - bMetrics.price || idCompareDesc(a, b);
    }
    if (sort === "unit_price_asc") {
      return (
        (aMetrics.unitPrice ?? Number.POSITIVE_INFINITY) -
          (bMetrics.unitPrice ?? Number.POSITIVE_INFINITY) ||
        idCompareDesc(a, b)
      );
    }
    if (sort === "valid_to_asc") {
      return (
        aMetrics.validTo.localeCompare(bMetrics.validTo) || idCompareDesc(a, b)
      );
    }
    if (sort === "store_asc") {
      return (
        aMetrics.storeLabel.localeCompare(bMetrics.storeLabel, "cs") ||
        idCompareDesc(a, b)
      );
    }
    return (
      bMetrics.savingsPercent - aMetrics.savingsPercent ||
      bMetrics.savingsKc - aMetrics.savingsKc ||
      aMetrics.validTo.localeCompare(bMetrics.validTo) ||
      idCompareDesc(a, b)
    );
  });
  return copy;
}

export function filterAndPaginateAkceOffers(
  activeOffers: OfferRow[],
  filters: AkceFilters,
  todayYmd: string,
  dataAsOfYmd = todayYmd,
): AkceOffersPageResult {
  const safeOffers: OfferRow[] = [];
  const metrics = new WeakMap<OfferRow, AkceOfferMetrics>();
  const stores = new Map<string, string>();
  const categories = new Map<string, string>();
  const promos = new Set<string>();

  for (const offer of activeOffers) {
    const offerMetrics = metricsForOffer(offer, todayYmd);
    if (!offerMetrics) continue;

    safeOffers.push(offer);
    metrics.set(offer, offerMetrics);

    const store = String(offer.store_id ?? "").trim();
    const category = publicRetailCategoryForOffer(offer);
    const promo = String(offer.promo_type ?? "").trim();
    if (store) stores.set(store, offerMetrics.storeLabel);
    if (category) categories.set(category.id, category.label);
    if (promo) promos.add(promo);
  }

  const query = normalizeSearch(filters.q);
  const soonYmd = addDaysYmd(todayYmd, 7);
  const filtered = safeOffers.filter((offer) => {
    const offerMetrics = metrics.get(offer)!;
    if (!matchesSearch(offer, query, offerMetrics.storeLabel)) return false;
    if (
      filters.store &&
      String(offer.store_id ?? "").trim() !== filters.store
    ) {
      return false;
    }
    if (
      filters.category &&
      !offerMatchesPublicRetailCategory(offer, filters.category)
    ) {
      return false;
    }
    if (
      filters.promo &&
      String(offer.promo_type ?? "").trim() !== filters.promo
    ) {
      return false;
    }
    if (filters.loyaltyOnly && !hasUsableLoyaltyPrice(offer)) {
      return false;
    }
    const validTo = offerMetrics.validTo;
    if (filters.validity === "ends_today" && validTo !== todayYmd) {
      return false;
    }
    if (
      filters.validity === "ends_soon" &&
      (validTo < todayYmd || validTo > soonYmd)
    ) {
      return false;
    }
    if (filters.minPrice != null && offerMetrics.price < filters.minPrice) {
      return false;
    }
    if (filters.maxPrice != null && offerMetrics.price > filters.maxPrice) {
      return false;
    }
    return true;
  });

  const ordered = sortOffers(filtered, filters.sort, metrics);
  const total = ordered.length;
  const totalPages = Math.max(1, Math.ceil(total / AKCE_PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page), totalPages);
  const offset = (page - 1) * AKCE_PAGE_SIZE;

  return {
    offers: ordered.slice(offset, offset + AKCE_PAGE_SIZE),
    total,
    page,
    totalPages,
    pageSize: AKCE_PAGE_SIZE,
    dataAsOfYmd,
    statusDateYmd: todayYmd,
    facets: {
      stores: [...stores.entries()]
        .map(([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label, "cs")),
      categories: [...categories.entries()]
        .map(([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label, "cs")),
      promos: [...promos].sort((a, b) => a.localeCompare(b, "cs")),
    },
    searchSuggestions: buildAkceSearchSuggestionOptions(safeOffers),
  };
}

export function prepareAkcePublicOffers(
  raw: OfferRow[],
  todayYmd: string,
  pipelineMode: OfferPipelineMode = getOfferPipelineMode(),
): { offers: OfferRow[]; dataAsOfYmd: string } {
  const publicRows = filterOffersForPublicSearch(
    raw as unknown as Record<string, unknown>[],
  ) as OfferRow[];
  const pipeline = runUserFacingOfferPipeline(
    publicRows,
    todayYmd,
    pipelineMode,
  );
  return {
    offers: preferLoyaltyRowWhenFlyerPairExists(pipeline.offers),
    dataAsOfYmd: pipeline.dataAsOfYmd,
  };
}

async function fetchAllVisibleOffers(signal: AbortSignal): Promise<OfferRow[]> {
  const supabaseUrl = getSupabaseUrlFromEnv();
  const publishableKey = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!supabaseUrl || !publishableKey) {
    throw new Error("Chybí veřejná konfigurace Supabase.");
  }

  const endpoint = new URL("/rest/v1/offers_visible", supabaseUrl);
  endpoint.searchParams.set("select", AKCE_VISIBLE_SELECT);
  endpoint.searchParams.set("is_active_today", "eq.true");
  endpoint.searchParams.set("limit", String(READ_CHUNK_SIZE));

  const response = await fetch(endpoint, {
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
      `Veřejné nabídky nelze načíst (HTTP ${response.status})${detail ? `: ${detail.slice(0, 240)}` : ""}`,
    );
  }

  const data = (await response.json()) as unknown[];
  return data.map((row) => {
    const record = row as Record<string, unknown>;
    return {
      ...record,
      id: normalizeDatabaseOfferId(record.id),
    } as unknown as OfferRow;
  });
}

export async function loadAkceOffersPage(
  filters: AkceFilters,
  todayYmd = new Date().toISOString().slice(0, 10),
): Promise<AkceOffersPageResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PUBLIC_READ_TIMEOUT_MS);
  let raw: OfferRow[];
  try {
    raw = await fetchAllVisibleOffers(controller.signal);
  } finally {
    clearTimeout(timeout);
  }
  const prepared = prepareAkcePublicOffers(raw, todayYmd);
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

export function parseAkceSort(raw: string): AkceSort {
  return (AKCE_SORTS as readonly string[]).includes(raw)
    ? (raw as AkceSort)
    : "recommended";
}

export function buildAkceHref(
  filters: AkceFilters,
  page = filters.page,
): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.store) params.set("store", filters.store);
  if (filters.category) params.set("category", filters.category);
  if (filters.validity) params.set("validity", filters.validity);
  if (filters.promo) params.set("promo", filters.promo);
  if (filters.loyaltyOnly) params.set("loyalty", "1");
  if (filters.minPrice != null) params.set("min", String(filters.minPrice));
  if (filters.maxPrice != null) params.set("max", String(filters.maxPrice));
  if (filters.sort !== "recommended") params.set("sort", filters.sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/akce?${query}` : "/akce";
}

export function buildAkceAliasTarget(
  params: Record<string, string | string[] | undefined>,
): string {
  const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
  const detail = first(params.nabidka).trim();
  if (detail) return `/nabidky/${encodeURIComponent(detail)}`;

  const output = new URLSearchParams();
  const q = first(params.q).trim();
  if (q) output.set("q", q);
  const sort = first(params.sort);
  if (sort === "savings_desc" || sort === "valid_to_asc" || sort === "store_asc") {
    output.set("sort", sort);
  }
  if (first(params.card) === "loyalty") output.set("loyalty", "1");
  if (first(params.timing) === "soon") output.set("validity", "ends_soon");
  const query = output.toString();
  return query ? `/akce?${query}` : "/akce";
}
