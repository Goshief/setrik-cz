import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import { runUserFacingOfferPipeline } from "./userFacingPipeline";

function row(id: string, patch: Partial<OfferRow> = {}): OfferRow {
  return {
    id,
    store_id: "lidl",
    extracted_name: "Máslo 250 g",
    normalized_name: "maslo 250 g",
    price_total: 39.9,
    brand: null,
    category: null,
    promo_type: "flyer",
    valid_from: "2025-03-01",
    valid_to: "2025-03-31",
    unit_price_value: null,
    unit_price_unit: null,
    review_status: "published",
    review_reason: null,
    ...patch,
  };
}

describe("runUserFacingOfferPipeline", () => {
  it("excludes expired and future offers, removes duplicates, and does not mutate input", () => {
    const current = row("1");
    const duplicate = row("2");
    const expired = row("3", { valid_from: "2025-01-01", valid_to: "2025-01-31" });
    const future = row("4", { valid_from: "2025-04-01", valid_to: "2025-04-30" });
    const input = [future, duplicate, expired, current];
    const snapshot = input.map((offer) => ({ ...offer }));

    const result = runUserFacingOfferPipeline(input, "2025-03-15", "legacy");

    expect(result.offers.map((offer) => offer.id)).toEqual(["2"]);
    expect(result.metrics.blockedByReason.expired).toBe(1);
    expect(result.metrics.blockedByReason.future).toBe(1);
    expect(result.metrics.duplicateDropped).toBe(1);
    expect(input).toEqual(snapshot);
  });
});
