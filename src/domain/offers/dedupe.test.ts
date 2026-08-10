import { describe, expect, it } from "vitest";
import { dedupeOffers, offerIdentityKey } from "./dedupe";
import type { OfferRow } from "@/lib/offerDisplay";

function base(): OfferRow {
  return {
    id: "1",
    store_id: "lidl",
    extracted_name: "Máslo 250 g",
    normalized_name: "Maslo 250 g",
    price_total: 29.9,
    price_standard: 39.9,
    brand: null,
    category: "Mléčné",
    promo_type: "flyer",
    unit_price_value: null,
    unit_price_unit: null,
    valid_from: "2025-03-01",
    valid_to: "2025-03-31",
    review_status: "published",
    review_reason: null,
  };
}

describe("dedupeOffers", () => {
  it("merges identical keys", () => {
    const a = base();
    const b = { ...base(), id: "2" };
    const { merged, duplicateDropped } = dedupeOffers([a, b]);
    expect(offerIdentityKey(a)).toBe(offerIdentityKey(b));
    expect(merged).toHaveLength(1);
    expect(duplicateDropped).toBe(1);
  });

  it("keeps different prices separate", () => {
    const a = base();
    const b = { ...base(), id: "2", price_total: 25 };
    const { merged, duplicateDropped } = dedupeOffers([a, b]);
    expect(merged).toHaveLength(2);
    expect(duplicateDropped).toBe(0);
  });
});
