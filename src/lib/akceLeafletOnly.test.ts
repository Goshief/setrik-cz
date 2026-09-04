import { describe, expect, it } from "vitest";
import {
  buildLeafletOffersEndpoint,
  isLeafletOffer,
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
});
