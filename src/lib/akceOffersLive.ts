import type { ProductCardData } from "@/components/prehled/types";
import type { AkceOffersPageResult } from "@/lib/akceOffersPage";
import {
  DEFAULT_AKCE_FILTERS,
  parseAkceFilters,
  type AkceFilters,
} from "@/lib/akceOffersQuery";

export const AKCE_OFFERS_API_PATH = "/api/akce/offers";

export type AkceOffersApiResponse = {
  result: AkceOffersPageResult | null;
  productCardsByOfferId: Record<string, ProductCardData>;
  unavailable: boolean;
};

export type AkceCatalogPhase =
  | "baked"
  | "loading"
  | "live"
  | "empty"
  | "unavailable";

export type AkceCatalogViewState = {
  result: AkceOffersPageResult | null;
  productCardsByOfferId: Record<string, ProductCardData>;
  phase: AkceCatalogPhase;
  unavailable: boolean;
};

export function akceUserQueryString(rawQuery: string): string {
  const params = new URLSearchParams(
    rawQuery.startsWith("?") ? rawQuery.slice(1) : rawQuery,
  );
  for (const key of [...params.keys()]) {
    if (key.startsWith("__")) params.delete(key);
  }
  return params.toString();
}

export function akceFiltersFromQueryString(rawQuery: string): AkceFilters {
  const params = new URLSearchParams(akceUserQueryString(rawQuery));
  const record: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    record[key] = value;
  }
  return parseAkceFilters(record);
}

export function isAkceOffersApiResponse(
  value: unknown,
): value is AkceOffersApiResponse {
  if (typeof value !== "object" || value == null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.unavailable === "boolean" &&
    (record.result == null || typeof record.result === "object") &&
    typeof record.productCardsByOfferId === "object" &&
    record.productCardsByOfferId != null
  );
}

/**
 * `/akce` is prerendered as static HTML so Cloudflare's 10 ms Worker CPU
 * budget is not spent on the cold first document. Keep baked cards visible
 * until a live refresh lands, and do not replace them with an outage shell.
 */
export function resolveAkceCatalogViewState(input: {
  initialResult: AkceOffersPageResult | null;
  initialProductCardsByOfferId: Record<string, ProductCardData>;
  fetchStatus: "pending" | "ok" | "error";
  fetched: AkceOffersApiResponse | null;
  hasUserFilters: boolean;
}): AkceCatalogViewState {
  const bakedResult = input.initialResult;
  const bakedCards = input.initialProductCardsByOfferId;

  if (input.fetchStatus === "ok" && input.fetched) {
    if (input.fetched.unavailable) {
      return bakedOrUnavailable(bakedResult, bakedCards, input.hasUserFilters);
    }
    const result = input.fetched.result;
    if (result && result.offers.length > 0) {
      return {
        result,
        productCardsByOfferId: input.fetched.productCardsByOfferId,
        phase: "live",
        unavailable: false,
      };
    }
    return {
      result,
      productCardsByOfferId: {},
      phase: "empty",
      unavailable: false,
    };
  }

  if (input.fetchStatus === "error") {
    return bakedOrUnavailable(bakedResult, bakedCards, input.hasUserFilters);
  }

  if (input.hasUserFilters) {
    return {
      result: bakedResult,
      productCardsByOfferId: bakedCards,
      phase: "loading",
      unavailable: false,
    };
  }

  if (bakedResult && bakedResult.offers.length > 0) {
    return {
      result: bakedResult,
      productCardsByOfferId: bakedCards,
      phase: "baked",
      unavailable: false,
    };
  }

  return {
    result: bakedResult,
    productCardsByOfferId: bakedCards,
    phase: bakedResult ? "empty" : "loading",
    unavailable: false,
  };
}

function bakedOrUnavailable(
  bakedResult: AkceOffersPageResult | null,
  bakedCards: Record<string, ProductCardData>,
  hasUserFilters: boolean,
): AkceCatalogViewState {
  if (bakedResult && bakedResult.offers.length > 0 && !hasUserFilters) {
    return {
      result: bakedResult,
      productCardsByOfferId: bakedCards,
      phase: "baked",
      unavailable: false,
    };
  }
  return {
    result: bakedResult,
    productCardsByOfferId: bakedCards,
    phase: "unavailable",
    unavailable: true,
  };
}

export function isDefaultAkceFilters(filters: AkceFilters): boolean {
  return (
    filters.q === DEFAULT_AKCE_FILTERS.q &&
    filters.store === DEFAULT_AKCE_FILTERS.store &&
    filters.category === DEFAULT_AKCE_FILTERS.category &&
    filters.validity === DEFAULT_AKCE_FILTERS.validity &&
    filters.promo === DEFAULT_AKCE_FILTERS.promo &&
    filters.loyaltyOnly === DEFAULT_AKCE_FILTERS.loyaltyOnly &&
    filters.minPrice === DEFAULT_AKCE_FILTERS.minPrice &&
    filters.maxPrice === DEFAULT_AKCE_FILTERS.maxPrice &&
    filters.sort === DEFAULT_AKCE_FILTERS.sort &&
    filters.page === DEFAULT_AKCE_FILTERS.page
  );
}

export function parsePreparedCatalog(json: string | null | undefined, now = Date.now()) {
  if (!json) return null;
  try {
    const payload = JSON.parse(json);
    const saved = Date.parse(payload?.preparedAt);
    if (!Number.isFinite(saved) || saved > now + 60_000 || now - saved >= 600_000) return null;
    if (!isAkceOffersApiResponse(payload) || payload.unavailable || !payload.result?.offers?.length) return null;
    const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date(now));
    return payload.result.statusDateYmd === day ? payload : null;
  } catch { return null; }
}
