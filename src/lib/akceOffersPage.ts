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
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const AKCE_PAGE_SIZE = 24;
const READ_CHUNK_SIZE = 500;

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

function publicPrice(offer: OfferRow, todayYmd: string): number | null {
  const resolved = resolveOfferPrice(offer, "shopping", todayYmd);
  return resolved.isPubliclyUsable && resolved.validityState === "active"
    ? resolved.effectivePrice
    : null;
}

function hasUsableLoyaltyPrice(offer: OfferRow): boolean {
  return (
    isDbTrue(offer.has_loyalty_card_price) &&
    parsePrice(offer.price_with_loyalty_card) != null
  );
}

function savingsPercent(offer: OfferRow, todayYmd: string): number {
  const price = resolveOfferPrice(offer, "shopping", todayYmd);
  if (
    price.savingsAmount == null ||
    price.referencePrice == null ||
    price.referencePrice <= 0
  ) {
    return 0;
  }
  return Math.round((price.savingsAmount / price.referencePrice) * 10_000) / 100;
}

function savingsKc(offer: OfferRow, todayYmd: string): number {
  const price = resolveOfferPrice(offer, "shopping", todayYmd);
  return price.isPubliclyUsable ? (price.savingsAmount ?? 0) : 0;
}

function validToValue(offer: OfferRow): string {
  return parseOfferDateYmd(offer.valid_to) ?? "9999-12-31";
}

function addDaysYmd(todayYmd: string, days: number): string {
  const date = new Date(`${todayYmd}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function matchesSearch(offer: OfferRow, q: string): boolean {
  if (!q) return true;
  const haystack = normalizeSearch(
    [
      offer.extracted_name,
      offer.normalized_name,
      offer.brand,
      offer.category,
      formatStoreDisplayName(offer.store_id),
    ].join(" "),
  );
  return haystack.includes(q);
}

function sortOffers(
  offers: OfferRow[],
  sort: AkceSort,
  todayYmd: string,
): OfferRow[] {
  const copy = [...offers];
  copy.sort((a, b) => {
    if (sort === "savings_desc") {
      return (
        savingsKc(b, todayYmd) -
          savingsKc(a, todayYmd) || idCompareDesc(a, b)
      );
    }
    if (sort === "price_asc") {
      return (
        (publicPrice(a, todayYmd) ?? Number.POSITIVE_INFINITY) -
          (publicPrice(b, todayYmd) ?? Number.POSITIVE_INFINITY) ||
        idCompareDesc(a, b)
      );
    }
    if (sort === "unit_price_asc") {
      return (
        (comparableUnitPriceForPrice(a, publicPrice(a, todayYmd)).value ??
          Number.POSITIVE_INFINITY) -
          (comparableUnitPriceForPrice(b, publicPrice(b, todayYmd)).value ??
            Number.POSITIVE_INFINITY) ||
        idCompareDesc(a, b)
      );
    }
    if (sort === "valid_to_asc") {
      return (
        validToValue(a).localeCompare(validToValue(b)) || idCompareDesc(a, b)
      );
    }
    if (sort === "store_asc") {
      return (
        formatStoreDisplayName(a.store_id).localeCompare(
          formatStoreDisplayName(b.store_id),
          "cs",
        ) || idCompareDesc(a, b)
      );
    }
    // Doporučené: doložené procento úspory, poté úspora v Kč a konec platnosti.
    return (
      savingsPercent(b, todayYmd) -
        savingsPercent(a, todayYmd) ||
      savingsKc(b, todayYmd) -
        savingsKc(a, todayYmd) ||
      validToValue(a).localeCompare(validToValue(b)) ||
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
  const safeOffers = activeOffers.filter(
    (offer) => publicPrice(offer, todayYmd) != null,
  );
  const stores = new Map<string, string>();
  const categories = new Map<string, string>();
  const promos = new Set<string>();

  for (const offer of safeOffers) {
    const store = String(offer.store_id ?? "").trim();
    const category = publicRetailCategoryForOffer(offer);
    const promo = String(offer.promo_type ?? "").trim();
    if (store) stores.set(store, formatStoreDisplayName(store));
    if (category) categories.set(category.id, category.label);
    if (promo) promos.add(promo);
  }

  const query = normalizeSearch(filters.q);
  const soonYmd = addDaysYmd(todayYmd, 7);
  const filtered = safeOffers.filter((offer) => {
    if (!matchesSearch(offer, query)) return false;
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
    if (
      filters.loyaltyOnly &&
      !hasUsableLoyaltyPrice(offer)
    ) {
      return false;
    }
    const validTo = parseOfferDateYmd(offer.valid_to);
    if (filters.validity === "ends_today" && validTo !== todayYmd) {
      return false;
    }
    if (
      filters.validity === "ends_soon" &&
      (!validTo || validTo < todayYmd || validTo > soonYmd)
    ) {
      return false;
    }
    const price = publicPrice(offer, todayYmd);
    if (price == null) return false;
    if (filters.minPrice != null && price < filters.minPrice) return false;
    if (filters.maxPrice != null && price > filters.maxPrice) return false;
    return true;
  });

  const ordered = sortOffers(filtered, filters.sort, todayYmd);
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

async function fetchAllVisibleOffers(): Promise<OfferRow[]> {
  const supabase = await createServerSupabaseClient();
  const rows: OfferRow[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("offers_visible")
      .select("*")
      .order("id", { ascending: true })
      .range(offset, offset + READ_CHUNK_SIZE - 1);
    if (error) throw error;

    const chunk = (data ?? []).map((row) => {
      const record = row as Record<string, unknown>;
      return {
        ...record,
        id: normalizeDatabaseOfferId(record.id),
      } as unknown as OfferRow;
    });
    rows.push(...chunk);
    if (chunk.length < READ_CHUNK_SIZE) break;
    offset += READ_CHUNK_SIZE;
  }

  return rows;
}

export async function loadAkceOffersPage(
  filters: AkceFilters,
  todayYmd = new Date().toISOString().slice(0, 10),
): Promise<AkceOffersPageResult> {
  const raw = await fetchAllVisibleOffers();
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
