import { describe, expect, it } from "vitest";
import { mapCanonicalProductHistoryRows } from "@/lib/canonicalProductPriceHistory";

describe("canonical product price history", () => {
  it("keeps exact canonical history across stores and sorts it chronologically", () => {
    const rows = mapCanonicalProductHistoryRows("11111111-1111-1111-1111-111111111111", [
      {
        offers_raw_id: "20",
        store_id: "lidl",
        product_id: "11111111-1111-1111-1111-111111111111",
        price_total: "44.90",
        currency: "CZK",
        created_at: "2026-09-03T08:00:00Z",
      },
      {
        offers_raw_id: "10",
        store_id: "albert",
        product_id: "11111111-1111-1111-1111-111111111111",
        price_total: 39.9,
        currency: "CZK",
        created_at: "2026-09-01T08:00:00Z",
      },
    ]);

    expect(rows.map((row) => [row.storeId, row.trackedPrice])).toEqual([
      ["albert", 39.9],
      ["lidl", 44.9],
    ]);
    expect(rows.every((row) => row.entityKey.startsWith("product:"))).toBe(true);
  });

  it("drops invalid prices instead of fabricating history", () => {
    const rows = mapCanonicalProductHistoryRows("p", [
      { offers_raw_id: "1", price_total: null },
      { offers_raw_id: "2", price_total: 0 },
      { offers_raw_id: "3", price_total: "not-a-price" },
    ]);
    expect(rows).toEqual([]);
  });
});
