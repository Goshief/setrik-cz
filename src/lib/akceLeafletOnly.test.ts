import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_AKCE_FILTERS } from "@/lib/akceOffersPage";
import type { OfferRow } from "@/lib/offerDisplay";

const loadAkceOffersPage = vi.fn();

vi.mock("@/lib/akceOffersPage", async () => {
  const actual = await vi.importActual<typeof import("@/lib/akceOffersPage")>(
    "@/lib/akceOffersPage",
  );
  return {
    ...actual,
    loadAkceOffersPage: (...args: unknown[]) => loadAkceOffersPage(...args),
  };
});

import {
  buildLeafletOffersEndpoint,
  isLeafletOffer,
  loadLeafletAkceOffersPage,
  shouldFallbackToPublicAkceCatalog,
} from "@/lib/akceLeafletOnly";

describe("leaflet-only /akce source contract", () => {
  it("filters the public REST read to active leaflet rows", () => {
    const url = buildLeafletOffersEndpoint("https://example.supabase.co");

    expect(url.pathname).toBe("/rest/v1/offers_visible");
    expect(url.searchParams.get("is_active_today")).toBe("eq.true");
    expect(url.searchParams.get("source_type")).toBe("eq.leaflet");
  });

  it("keeps only canonical leaflet rows as an application-level guard", () => {
    expect(isLeafletOffer({ source_type: "leaflet" })).toBe(true);
    expect(isLeafletOffer({ source_type: " LEAFLET " })).toBe(true);
    expect(isLeafletOffer({ source_type: "regular" })).toBe(false);
    expect(isLeafletOffer({ source_type: "eshop" })).toBe(false);
    expect(isLeafletOffer({ source_type: "test" })).toBe(false);
    expect(isLeafletOffer({ source_type: "unknown" })).toBe(false);
    expect(isLeafletOffer({ source_type: null })).toBe(false);
  });

  it("falls back to the public catalog when no leaflet rows survive", () => {
    expect(shouldFallbackToPublicAkceCatalog([])).toBe(true);
    expect(
      shouldFallbackToPublicAkceCatalog([
        { id: "42", source_type: "leaflet" } as OfferRow,
      ]),
    ).toBe(false);
  });
});

describe("leaflet-only /akce empty-catalog fallback", () => {
  beforeEach(() => {
    loadAkceOffersPage.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [],
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads the public catalog instead of baking an empty /akce page", async () => {
    loadAkceOffersPage.mockResolvedValue({
      offers: [
        {
          id: "307",
          extracted_name: "Banány 1 kg",
          source_type: "test",
        },
      ],
      total: 1,
      page: 1,
      totalPages: 1,
      pageSize: 24,
      dataAsOfYmd: "2026-09-04",
      statusDateYmd: "2026-09-04",
      facets: { stores: [], categories: [], promos: [] },
      searchSuggestions: [],
    });

    const result = await loadLeafletAkceOffersPage(
      DEFAULT_AKCE_FILTERS,
      "2026-09-04",
    );

    const fetchMock = vi.mocked(globalThis.fetch);
    expect(fetchMock).toHaveBeenCalled();
    const leafletRequest = fetchMock.mock.calls[0]?.[0];
    expect(String(leafletRequest)).toContain("source_type=eq.leaflet");
    expect(loadAkceOffersPage).toHaveBeenCalledWith(
      DEFAULT_AKCE_FILTERS,
      "2026-09-04",
    );
    expect(result.offers).toHaveLength(1);
    expect(result.offers[0]?.id).toBe("307");
  });
});
