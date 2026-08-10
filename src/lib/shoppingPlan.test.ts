import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { computeShoppingPlan } from "@/lib/shoppingPlan";

const TODAY = "2026-07-29";

function entry(
  offerId: string,
  label: string,
  quantity = 1,
): ShoppingListEntry {
  return {
    listKey: `p:${offerId}`,
    type: "product",
    label,
    offerId,
    quantity,
  };
}

function offer(
  id: string,
  storeId: string,
  price: number,
  overrides: Partial<OfferRow> = {},
): OfferRow {
  return {
    id,
    store_id: storeId,
    extracted_name: `Položka ${id}`,
    normalized_name: `polozka ${id}`,
    price_total: price,
    price_standard: price + 10,
    brand: null,
    category: "Test",
    unit_price_value: null,
    unit_price_unit: null,
    valid_from: "2026-07-01",
    valid_to: "2026-07-31",
    review_status: "published",
    review_reason: null,
    ...overrides,
  };
}

describe("computeShoppingPlan", () => {
  it("spočítá úplnou dnešní variantu včetně množství a pokrytí", () => {
    const plan = computeShoppingPlan(
      [entry("1", "Mléko", 2), entry("2", "Chléb")],
      [offer("1", "lidl", 30), offer("2", "albert", 40)],
      TODAY,
    );
    const today = plan.variants.find((variant) => variant.id === "today");

    expect(today).toMatchObject({
      complete: true,
      coveredItemCount: 2,
      totalItemCount: 2,
      totalKc: 100,
      savingsKc: null,
    });
    expect(plan.coveredItemCount).toBe(2);
    expect(plan.possibleSavingsKc).toBeNull();
    expect(plan.recommendedVariantId).toBeNull();
  });

  it("nevytvoří úsporu z duplicitních snímků stejného stabilního offerId", () => {
    const plan = computeShoppingPlan(
      [entry("1", "Mléko")],
      [
        offer("1", "lidl", 30),
        offer("1", "lidl", 25, {
          valid_from: "2026-08-02",
          valid_to: "2026-08-08",
        }),
      ],
      TODAY,
    );

    expect(plan.possibleSavingsKc).toBeNull();
    expect(plan.recommendedVariantId).toBeNull();
  });

  it("nikdy nevytvoří úsporu ani celkovou cenu porovnáním neúplného košíku", () => {
    const plan = computeShoppingPlan(
      [entry("1", "Mléko"), entry("missing", "Velmi dlouhý český název položky bez nabídky")],
      [offer("1", "lidl", 30)],
      TODAY,
    );
    const today = plan.variants.find((variant) => variant.id === "today");

    expect(today).toMatchObject({
      available: true,
      complete: false,
      coveredItemCount: 1,
      totalItemCount: 2,
      totalKc: null,
      documentedSubtotalKc: 30,
      savingsKc: null,
    });
    expect(plan.possibleSavingsKc).toBeNull();
    expect(plan.recommendedVariantId).toBeNull();
  });

  it("variantu Počkat zpřístupní jen pro skutečná budoucí data", () => {
    const plan = computeShoppingPlan(
      [entry("3", "Jogurt")],
      [
        offer("3", "kaufland", 22, {
          valid_from: "2026-08-02",
          valid_to: "2026-08-08",
        }),
      ],
      TODAY,
    );
    const wait = plan.variants.find((variant) => variant.id === "wait");

    expect(wait).toMatchObject({
      available: true,
      complete: true,
      totalKc: 22,
      coveredItemCount: 1,
    });
    expect(plan.recommendedVariantId).toBeNull();
  });

  it("split zpřístupní jen při úplném pokrytí alespoň dvěma obchody", () => {
    const complete = computeShoppingPlan(
      [entry("1", "Mléko"), entry("2", "Chléb")],
      [offer("1", "lidl", 30), offer("2", "albert", 40)],
      TODAY,
    );
    const incomplete = computeShoppingPlan(
      [entry("1", "Mléko"), entry("missing", "Chléb")],
      [offer("1", "lidl", 30)],
      TODAY,
    );

    expect(
      complete.variants.find((variant) => variant.id === "split"),
    ).toMatchObject({
      available: true,
      complete: true,
      totalKc: 70,
      storeNames: ["Lidl", "Albert"],
    });
    expect(
      incomplete.variants.find((variant) => variant.id === "split"),
    ).toMatchObject({
      available: false,
      complete: false,
      totalKc: null,
      savingsKc: null,
    });
  });
});
