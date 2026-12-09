import { describe, expect, it } from "vitest";
import { cheapestComparableOffers } from "./cheapestComparableOffers";
import type { OfferRow } from "./offerDisplay";

describe("cheapestComparableOffers", () => {
  it("keeps the cheapest store for the same product and package", () => {
    const offer = (id: number, price: number, qty: number, store: string): OfferRow => ({
      id: String(id),
      store_id: store,
      extracted_name: "Jablko",
      comparable_group_key: "apples",
      price_total: price,
      pack_qty: 1,
      pack_unit_qty: qty,
      pack_unit: "kg",
      valid_from: "2026-12-01",
      valid_to: "2026-12-31",
    } as OfferRow);

    const costly = offer(1, 30, 1, "lidl");
    const cheaper = offer(2, 20, 1, "kaufland");
    const differentPackage = offer(3, 40, 2, "albert");
    expect(cheapestComparableOffers([costly, cheaper, differentPackage], "2026-12-09"))
      .toEqual([cheaper, differentPackage]);
  });
});
