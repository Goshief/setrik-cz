import { describe, expect, it } from "vitest";
import type { OfferRow } from "./offerDisplay";
import {
  estimateShoppingListSavingsKc,
  estimateShoppingListTotalPayKc,
} from "./estimateShoppingListSavings";
import { calculateShoppingListSavings, computeCartScenarios } from "./shoppingListScenarios";
import type { ShoppingListEntry } from "./shoppingListTypes";

const entry: ShoppingListEntry = {
  listKey: "p:1",
  type: "product",
  label: "Máslo",
  offerId: "1",
  quantity: 3,
};

const offer: OfferRow = {
  id: "1",
  store_id: "lidl",
  extracted_name: "Máslo",
  normalized_name: "maslo",
  price_total: 100,
  price_after_sale: 80,
  price_with_loyalty_card: 60,
  has_loyalty_card_price: true,
  price_standard: 100,
  brand: null,
  category: "Mléčné",
  unit_price_value: null,
  unit_price_unit: null,
  review_status: null,
  review_reason: null,
  valid_from: "2020-01-01",
  valid_to: "2099-12-31",
};

describe("shopping list quantity calculations", () => {
  it("násobí dnešní cenu, nejlepší cenu, úsporu a scenario totals", () => {
    const scenarios = computeCartScenarios([entry], [offer]);

    expect(scenarios.todayListTotal).toBe(300);
    expect(scenarios.bestPayTotal).toBe(240);
    expect(scenarios.scenarioSavings).toBe(60);
    expect(calculateShoppingListSavings([entry], [offer])).toMatchObject({
      savingsKc: 60, percent: 20, referenceTotalKc: 300,
      paidTotalKc: 240, pricedEntryCount: 1, discountedEntryCount: 1,
    });
    expect(scenarios.matchedEntryCount).toBe(1);
    expect(estimateShoppingListTotalPayKc([entry], [offer])).toBe(240);
    expect(estimateShoppingListSavingsKc([entry], [offer])).toBe(60);
  });

  it("nezapočítá loyalty cenu a má shodnou cenu ve scénáři i shopping KPI", () => {
    const scenarios = computeCartScenarios([entry], [offer]);

    expect(scenarios.bestPayTotal).toBe(240);
    expect(estimateShoppingListTotalPayKc([entry], [offer])).toBe(
      scenarios.bestPayTotal,
    );
  });

  it.each([
    ["blocked", { price_public_blocked: true }],
    ["future", { valid_from: "2099-12-01", valid_to: "2099-12-31" }],
    ["expired", { valid_from: "2020-01-01", valid_to: "2020-01-31" }],
    [
      "null",
      {
        price_total: null,
        price_corrected_total: null,
        price_standard: null,
        price_after_sale: null,
        price_with_loyalty_card: null,
      },
    ],
  ])("nezapočítá %s nabídku jako aktivní", (_label, overrides) => {
    const unavailable = { ...offer, ...overrides };
    const scenarios = computeCartScenarios([entry], [unavailable]);

    expect(scenarios).toMatchObject({
      todayListTotal: 0,
      bestPayTotal: 0,
      scenarioSavings: 0,
      matchedEntryCount: 0,
    });
    expect(estimateShoppingListTotalPayKc([entry], [unavailable])).toBe(0);
  });

  it("použije corrected cenu ve scénáři i shopping KPI", () => {
    const corrected = {
      ...offer,
      price_corrected_total: 75,
      price_after_sale: null,
      price_standard: null,
      price_with_loyalty_card: null,
      has_loyalty_card_price: false,
    };
    const scenarios = computeCartScenarios([entry], [corrected]);

    expect(scenarios.bestPayTotal).toBe(225);
    expect(estimateShoppingListTotalPayKc([entry], [corrected])).toBe(225);
  });

  it("nevykáže úsporu ani split cenu pro neúplně pokrytý košík", () => {
    const missing: ShoppingListEntry = {
      listKey: "p:missing",
      type: "product",
      label: "Chybějící položka",
      offerId: "missing",
      quantity: 1,
    };
    const scenarios = computeCartScenarios([entry, missing], [offer]);

    expect(scenarios.matchedEntryCount).toBe(1);
    expect(scenarios.scenarioSavings).toBe(0);
    expect(calculateShoppingListSavings([entry, missing], [offer])).toMatchObject({
      savingsKc: 60, percent: 20, pricedEntryCount: 1, discountedEntryCount: 1, entryCount: 2,
    });
    expect(scenarios.splitTotal).toBeNull();
  });
});
