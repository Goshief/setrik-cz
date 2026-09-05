import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_AKCE_FILTERS } from "@/lib/akceOffersPage";

import {
  buildLeafletOffersEndpoint,
  isLeafletOffer,
  loadLeafletAkceOffersPage,
} from "@/lib/akceLeafletOnly";

describe("leaflet-only /akce source contract", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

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

  it("returns an honest empty catalog when there are no active leaflet rows", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [],
      }),
    );

    const result = await loadLeafletAkceOffersPage(
      DEFAULT_AKCE_FILTERS,
      "2026-09-04",
    );

    expect(result.offers).toEqual([]);
    expect(result.total).toBe(0);
  });

  it("never leaks non-leaflet rows even if the RPC payload is polluted", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          { id: 1, source_type: "test", extracted_name: "Synthetic" },
          { id: 2, source_type: "regular", extracted_name: "Regular" },
          { id: 3, source_type: "leaflet", extracted_name: "Leaflet", valid_to: "2026-09-10" },
        ],
      }),
    );

    const result = await loadLeafletAkceOffersPage(
      DEFAULT_AKCE_FILTERS,
      "2026-09-04",
    );

    expect(result.offers.every((offer) => offer.source_type === "leaflet")).toBe(true);
    expect(result.offers.map((offer) => String(offer.id))).not.toContain("1");
    expect(result.offers.map((offer) => String(offer.id))).not.toContain("2");
  });
});
