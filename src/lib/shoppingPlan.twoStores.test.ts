import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { computeShoppingPlan } from "@/lib/shoppingPlan";

const TODAY = "2026-07-29";

function entry(id: string, label: string): ShoppingListEntry {
  return {
    listKey: `p:${id}`,
    type: "product",
    label,
    offerId: id,
    quantity: 1,
  };
}

function offer(
  id: string,
  storeId: string,
  price: number,
  family: string,
  name: string,
): OfferRow {
  return {
    id,
    store_id: storeId,
    extracted_name: `${name} 1 ks`,
    normalized_name: name.toLocaleLowerCase("cs-CZ"),
    product_family_key: family,
    price_total: price,
    price_standard: price + 10,
    brand: null,
    category: "Test",
    pack_unit: "ks",
    pack_unit_qty: 1,
    unit_base: "ks",
    unit_base_qty: 1,
    unit_price_value: price,
    unit_price_unit: "Kč/ks",
    valid_from: "2026-07-01",
    valid_to: "2026-07-31",
    review_status: "published",
    review_reason: null,
  };
}

describe("shopping plan – cheapest two-store combination", () => {
  it("vybere nejlevnější dvojici obchodů, která pokryje celý seznam", () => {
    const plan = computeShoppingPlan(
      [
        entry("milk-a", "Mléko"),
        entry("bread-a", "Chléb"),
        entry("butter-a", "Máslo"),
      ],
      [
        offer("milk-a", "lidl", 30, "milk|1", "Mléko"),
        offer("milk-b", "albert", 22, "milk|1", "Mléko"),
        offer("bread-a", "lidl", 35, "bread|1", "Chléb"),
        offer("bread-b", "kaufland", 20, "bread|1", "Chléb"),
        offer("butter-a", "albert", 50, "butter|1", "Máslo"),
        offer("butter-b", "kaufland", 48, "butter|1", "Máslo"),
      ],
      TODAY,
      { maxStores: 2 },
    );

    const twoStores = plan.storeLimitVariants.find(
      (variant) => variant.maxStores === 2,
    );

    expect(twoStores).toMatchObject({
      complete: true,
      totalKc: 90,
      stopCount: 2,
    });
    expect(new Set(twoStores?.storeNames)).toEqual(new Set(["Albert", "Kaufland"]));
    expect(twoStores?.items.map((item) => [item.label, item.storeName, item.unitPriceKc]))
      .toEqual([
        ["Mléko 1 ks", "Albert", 22],
        ["Chléb 1 ks", "Kaufland", 20],
        ["Máslo 1 ks", "Kaufland", 48],
      ]);
  });

  it("nepoužije třetí obchod, i když by jednotlivá položka byla levnější", () => {
    const plan = computeShoppingPlan(
      [entry("a", "A"), entry("b", "B"), entry("c", "C")],
      [
        offer("a", "lidl", 10, "a|1", "A"),
        offer("a2", "albert", 12, "a|1", "A"),
        offer("b", "albert", 10, "b|1", "B"),
        offer("b2", "kaufland", 12, "b|1", "B"),
        offer("c", "kaufland", 10, "c|1", "C"),
        offer("c2", "lidl", 12, "c|1", "C"),
      ],
      TODAY,
      { maxStores: 2 },
    );

    const twoStores = plan.storeLimitVariants.find(
      (variant) => variant.maxStores === 2,
    );

    expect(twoStores?.complete).toBe(true);
    expect(twoStores?.stopCount).toBeLessThanOrEqual(2);
    expect(twoStores?.totalKc).toBe(32);
  });
});
