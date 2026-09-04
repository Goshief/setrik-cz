import { describe, expect, it } from "vitest";
import type { ProductCardData } from "@/components/prehled/types";
import type { AkceOffersPageResult } from "./akceOffersPage";
import {
  akceUserQueryString,
  isDefaultAkceFilters,
  resolveAkceCatalogViewState,
  type AkceOffersApiResponse,
} from "./akceOffersLive";
import { DEFAULT_AKCE_FILTERS, parseAkceFilters } from "./akceOffersPage";

function result(
  overrides: Partial<AkceOffersPageResult> = {},
): AkceOffersPageResult {
  return {
    offers: [{ id: "1", extracted_name: "Máslo" } as AkceOffersPageResult["offers"][number]],
    total: 1,
    page: 1,
    totalPages: 1,
    pageSize: 24,
    dataAsOfYmd: "2026-09-04",
    statusDateYmd: "2026-09-04",
    facets: { stores: [], categories: [], promos: [] },
    searchSuggestions: [],
    ...overrides,
  };
}

const bakedCards: Record<string, ProductCardData> = {
  "1": {
    id: "1",
    name: "Máslo",
    store: "Lidl",
    currentPrice: 10,
    originalPrice: 10,
    hasSale: false,
    status: "buy",
    oftenDiscounted: false,
    saleSoon: false,
    prehledSection: "none",
  },
};

describe("akce live catalog", () => {
  it("strips CI smoke query params so the baked default catalog stays selected", () => {
    expect(
      akceUserQueryString("__cold_stream=33842569970-1&__smoke=1"),
    ).toBe("");
    expect(akceUserQueryString("store=lidl&__cold_stream=1")).toBe("store=lidl");
    expect(isDefaultAkceFilters(DEFAULT_AKCE_FILTERS)).toBe(true);
    expect(isDefaultAkceFilters(parseAkceFilters({ store: "lidl" }))).toBe(false);
  });

  it("keeps baked products visible while a default-view refresh is in flight", () => {
    const view = resolveAkceCatalogViewState({
      initialResult: result(),
      initialProductCardsByOfferId: bakedCards,
      fetchStatus: "pending",
      fetched: null,
      hasUserFilters: false,
    });

    expect(view.phase).toBe("baked");
    expect(view.result?.offers[0]?.id).toBe("1");
    expect(view.unavailable).toBe(false);
  });

  it("does not replace baked products with an outage shell", () => {
    const fetched: AkceOffersApiResponse = {
      result: null,
      productCardsByOfferId: {},
      unavailable: true,
    };
    const view = resolveAkceCatalogViewState({
      initialResult: result(),
      initialProductCardsByOfferId: bakedCards,
      fetchStatus: "ok",
      fetched,
      hasUserFilters: false,
    });

    expect(view.phase).toBe("baked");
    expect(view.result?.offers).toHaveLength(1);
    expect(view.unavailable).toBe(false);
  });

  it("shows a loading phase for filtered URLs until live results arrive", () => {
    const view = resolveAkceCatalogViewState({
      initialResult: result(),
      initialProductCardsByOfferId: bakedCards,
      fetchStatus: "pending",
      fetched: null,
      hasUserFilters: true,
    });

    expect(view.phase).toBe("loading");
  });
});
