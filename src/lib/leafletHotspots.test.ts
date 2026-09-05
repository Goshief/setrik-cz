import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildLeafletHotspots } from "./leafletHotspots";

const offer: OfferRow = {
  id: "42",
  store_id: "lidl",
  extracted_name: "Máslo 250 g",
  normalized_name: "maslo 250 g",
  product_name: "Máslo 250 g",
  price_total: 39.9,
  price_after_sale: 39.9,
  brand: null,
  category: "Mléčné",
  unit_price_value: null,
  unit_price_unit: null,
  review_status: "published",
  review_reason: null,
};

describe("leaflet hotspots", () => {
  it("accepts approved normalized geometry and keeps offer/detail/compare actions", () => {
    const result = buildLeafletHotspots([
      { approved_offer_id: "42", page_number: 3, normalized_bbox: [0.1, 0.2, 0.3, 0.25] },
    ], [offer]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ offerId: "42", page: 3, x: 0.1, y: 0.2, width: 0.3, height: 0.25 });
    expect(result[0]?.offerHref).toMatch(/^\/nabidky\//);
    expect(result[0]?.compareHref).toContain("/hledani?q=");
  });

  it("normalizes pixel geometry only when source dimensions are known", () => {
    const result = buildLeafletHotspots([
      { approved_offer_id: "42", page_index: 0, bbox: [100, 200, 300, 400], page_width: 1000, page_height: 2000 },
    ], [offer]);
    expect(result[0]).toMatchObject({ page: 1, x: 0.1, y: 0.1, width: 0.3, height: 0.2 });
  });

  it("never invents hotspot positions when geometry is missing or unnormalizable", () => {
    expect(buildLeafletHotspots([{ approved_offer_id: "42", page_number: 1 }], [offer])).toEqual([]);
    expect(buildLeafletHotspots([{ approved_offer_id: "42", page_number: 1, bbox: [100, 200, 300, 400] }], [offer])).toEqual([]);
  });
});
