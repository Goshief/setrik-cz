import { describe, it, expect } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import { sortOffersForFeedMode } from "./sortOffersForFeed";

function row(
  id: string,
  savings: { ref: number; pay: number },
): OfferRow {
  return {
    id,
    store_id: "a",
    extracted_name: "x",
    normalized_name: null,
    price_total: savings.pay,
    price_standard: savings.ref,
    brand: null,
    category: null,
    valid_from: "2025-01-01",
    valid_to: "2099-12-31",
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
  } as OfferRow;
}

describe("sortOffersForFeedMode", () => {
  it("savings_desc: největší rozdíl první", () => {
    const a = row("1", { ref: 100, pay: 60 });
    const b = row("2", { ref: 100, pay: 90 });
    const c = row("3", { ref: 50, pay: 50 });
    const sorted = sortOffersForFeedMode([c, a, b], "savings_desc");
    expect(sorted.map((x) => x.id)).toEqual(["1", "2", "3"]);
  });

  it("uses a deterministic id tie-breaker and does not mutate input", () => {
    const a = row("10", { ref: 100, pay: 80 });
    const b = row("2", { ref: 100, pay: 80 });
    const firstInput = [b, a];
    const secondInput = [a, b];

    expect(sortOffersForFeedMode(firstInput, "savings_desc").map((x) => x.id))
      .toEqual(["10", "2"]);
    expect(sortOffersForFeedMode(secondInput, "savings_desc").map((x) => x.id))
      .toEqual(["10", "2"]);
    expect(firstInput.map((x) => x.id)).toEqual(["2", "10"]);
    expect(secondInput.map((x) => x.id)).toEqual(["10", "2"]);
  });
});
