import { describe, expect, it } from "vitest";
import { isPublishedForUserFacing } from "./pipeline";
import type { OfferRow } from "@/lib/offerDisplay";

function row(review_status: string | null): OfferRow {
  return {
    id: "1",
    store_id: "x",
    extracted_name: "X",
    normalized_name: null,
    price_total: 1,
    brand: null,
    category: null,
    unit_price_value: null,
    unit_price_unit: null,
    review_status,
    review_reason: null,
  };
}

describe("pipeline", () => {
  it("strict requires published", () => {
    expect(isPublishedForUserFacing(row(null), "strict")).toBe(false);
    expect(isPublishedForUserFacing(row("published"), "strict")).toBe(true);
  });

  it("legacy allows null when not QA-blocked", () => {
    expect(isPublishedForUserFacing(row(null), "legacy")).toBe(true);
  });

  it("blocks QA statuses", () => {
    expect(isPublishedForUserFacing(row("review"), "legacy")).toBe(false);
  });
});
