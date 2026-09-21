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
  it("reads from the validated source-leaflet RPC", () => {
    const url = buildLeafletOffersEndpoint("https://example.supabase.co");

    expect(url.pathname).toBe("/rest/v1/rpc/get_active_leaflet_offers");
    expect(url.searchParams.get("select")).toBeTruthy();
    expect(url.searchParams.get("limit")).toBe("1000");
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

  it("never falls back to test or general catalog rows", () => {
    expect(shouldFallbackToPublicAkceCatalog([])).toBe(false);
    expect(
      shouldFallbackToPublicAkceCatalog([
        { id: "42", source_type: "leaflet" } as OfferRow,
      ]),
    ).toBe(false);
  });
});

describe("leaflet-only /akce empty catalog", () => {
  beforeEach(() => {
    loadAkceOffersPage.mockReset();
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-server-role");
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
    vi.unstubAllEnvs();
  });

  it("returns a valid empty result without loading the public catalog", async () => {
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
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers.apikey).toBe("test-server-role");
    expect(headers.Authorization).toBe("Bearer test-server-role");
    expect(headers.apikey).not.toBe(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
    const leafletRequest = String(fetchMock.mock.calls[0]?.[0]);
    expect(leafletRequest).toContain("/rest/v1/rpc/get_active_leaflet_offers");
    expect(loadAkceOffersPage).not.toHaveBeenCalled();
    expect(result.offers).toHaveLength(0);
    expect(result.total).toBe(0);
  });
});
