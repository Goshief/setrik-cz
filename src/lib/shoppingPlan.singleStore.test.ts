import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { computeShoppingPlan } from "@/lib/shoppingPlan";

const TODAY = "2026-09-05";

function offer(
  id: string,
  storeId: string,
  family: string,
  price: number,
): OfferRow {
  return {
    id,
    store_id: storeId,
    extracted_name: family,
    normalized_name: family,
    product_family_key: family,
    comparable_group_key: family,
    price_total: price,
    price_standard: price,
    price_after_sale: null,
    price_with_loyalty_card: null,
    has_loyalty_card_price: false,
    price_public_blocked: false,
    price_anomaly_flag: false,
    promo_type: "standard_offer",
    brand: null,
    category: "test",
    pack_qty: 1,
    pack_unit: "ks",
    pack_unit_qty: 1,
    unit_base: "ks",
    unit_base_qty: 1,
    valid_from: TODAY,
    valid_to: "2026-09-30",
    is_active_today: true,
    is_future: false,
    unit_price_value: price,
    unit_price_unit: "Kč/ks",
    review_status: "approved",
    review_reason: null,
  } as OfferRow;
}

function entry(listKey: string, offerId: string, family: string): ShoppingListEntry {
  return {
    listKey,
    offerId,
    quantity: 1,
    label: family,
    productFamilyKey: family,
    comparableGroupKey: family,
  } as unknown as ShoppingListEntry;
}

describe("shopping plan – cheapest single store", () => {
  it("vybere nejlevnější jediný obchod, který pokryje celý seznam", () => {
    const entries = [
      entry("milk", "a1", "milk"),
      entry("bread", "a2", "bread"),
    ];

    const offers: OfferRow[] = [
      offer("a1", "store-a", "milk", 30),
      offer("a2", "store-a", "bread", 40),
      offer("b1", "store-b", "milk", 25),
      offer("b2", "store-b", "bread", 35),
      offer("c1", "store-c", "milk", 20),
    ];

    const plan = computeShoppingPlan(entries, offers, TODAY, { maxStores: 3 });
    const singleStore = plan.storeLimitVariants.find((variant) => variant.maxStores === 1);

    expect(singleStore).toBeDefined();
    expect(singleStore?.complete).toBe(true);
    expect(singleStore?.storeNames).toHaveLength(1);
    expect(singleStore?.totalKc).toBe(60);
    expect(singleStore?.items.every((item) => item.storeId === "store-b")).toBe(true);
  });

  it("nepředstírá úplný košík, pokud žádný jediný obchod nepokryje všechny položky", () => {
    const entries = [
      entry("milk", "a1", "milk"),
      entry("bread", "b2", "bread"),
    ];

    const offers: OfferRow[] = [
      offer("a1", "store-a", "milk", 30),
      offer("b2", "store-b", "bread", 35),
    ];

    const plan = computeShoppingPlan(entries, offers, TODAY, { maxStores: 3 });
    const singleStore = plan.storeLimitVariants.find((variant) => variant.maxStores === 1);

    expect(singleStore).toBeDefined();
    expect(singleStore?.complete).toBe(false);
    expect(singleStore?.totalKc).toBeNull();
    expect(singleStore?.coveredItemCount).toBe(1);
  });
});