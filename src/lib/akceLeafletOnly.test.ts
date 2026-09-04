import { describe, expect, it } from "vitest";
import {
  buildLeafletOffersEndpoint,
  isLeafletOffer,
} from "@/lib/akceLeafletOnly";

describe("leaflet-only /akce source contract", () => {
  it("reads from the DB view that requires current source-leaflet validity", () => {
    const url = buildLeafletOffersEndpoint("https://example.supabase.co");

    expect(url.pathname).toBe("/rest/v1/leaflet_offers_visible");
    expect(url.searchParams.get("is_active_today")).toBeNull();
    expect(url.searchParams.get("source_type")).toBeNull();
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
