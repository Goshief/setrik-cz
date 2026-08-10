import { describe, expect, it } from "vitest";
import type { OfferRow } from "./offerDisplay";
import {
  comparableUnitPriceForPrice,
  comparableUnitPriceFromOffer,
  hasConsistentComparablePackage,
} from "./comparableUnitPrice";
import { computeOffersRawDerivedFields } from "./computeOffersRawDerivedFields";
import { computeUnitPriceFields } from "./computeUnitPrice";

function derive(
  priceTotal: number,
  packQty: number,
  packUnit: string,
  packUnitQty: number,
) {
  return computeOffersRawDerivedFields({
    extracted_name: "Testovací balení",
    price_total: priceTotal,
    pack_qty: packQty,
    pack_unit: packUnit,
    pack_unit_qty: packUnitQty,
  });
}

function offer(partial: Partial<OfferRow>): OfferRow {
  return {
    id: "test",
    store_id: null,
    extracted_name: "Testovací balení",
    normalized_name: "testovaci baleni",
    price_total: 90,
    brand: null,
    category: null,
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
    ...partial,
  };
}

describe("comparable package unit price", () => {
  it.each([
    {
      label: "500 ml za 20 Kč",
      args: [20, 1, "ml", 500] as const,
      total: null,
      value: 40,
      unit: "1 l",
    },
    {
      label: "6 × 500 ml za 90 Kč",
      args: [90, 6, "ml", 500] as const,
      total: 3000,
      value: 30,
      unit: "1 l",
    },
    {
      label: "4 × 250 g za 100 Kč",
      args: [100, 4, "g", 250] as const,
      total: 1000,
      value: 100,
      unit: "1 kg",
    },
    {
      label: "10 × 100 g za 150 Kč",
      args: [150, 10, "g", 100] as const,
      total: 1000,
      value: 150,
      unit: "1 kg",
    },
    {
      label: "12 ks za 120 Kč",
      args: [120, 12, "ks", 1] as const,
      total: 12,
      value: 10,
      unit: "1 ks",
    },
  ])("počítá $label", ({ args, total, value, unit }) => {
    const result = derive(args[0], args[1], args[2], args[3]);
    expect(result.multipack_total_base_qty).toBe(total);
    expect(result.unit_price_value).toBe(value);
    expect(result.unit_price_unit).toBe(unit);
  });

  it("nemění jmenovatel běžného balení", () => {
    const result = derive(50, 1, "g", 250);
    expect(result.is_multipack).toBe(false);
    expect(result.unit_base_qty).toBe(250);
    expect(result.unit_price_value).toBe(200);
  });

  it("vrací null místo NaN, Infinity, nuly nebo záporné ceny", () => {
    const missingQty = computeOffersRawDerivedFields({
      price_total: 20,
      pack_qty: 1,
      pack_unit: "ml",
      pack_unit_qty: null,
    });
    expect(missingQty.unit_price_value).toBeNull();
    expect(missingQty.unit_price_unit).toBeNull();

    expect(computeUnitPriceFields(0, "ml", 500)).toEqual({
      unit_price_value: null,
      unit_price_unit: null,
    });
    expect(computeUnitPriceFields(-20, "ml", 500)).toEqual({
      unit_price_value: null,
      unit_price_unit: null,
    });
    expect(computeUnitPriceFields(20, "ml", Number.POSITIVE_INFINITY)).toEqual({
      unit_price_value: null,
      unit_price_unit: null,
    });
  });

  it("nepoužije total multipacku, pokud count není platný", () => {
    const result = comparableUnitPriceFromOffer(
      offer({
        unit_base: "ml",
        unit_base_qty: 500,
        pack_qty: 1,
        multipack_count: 0,
        multipack_total_base_qty: 3000,
      }),
    );
    expect(result).toEqual({ value: 180, unitLabel: "1 l" });
  });

  it("import a runtime fallback používají stejné celkové množství", () => {
    const imported = derive(90, 6, "ml", 500);
    const runtime = comparableUnitPriceFromOffer(
      offer({
        price_total: 90,
        pack_qty: 6,
        pack_unit: "ml",
        pack_unit_qty: 500,
        unit_base: imported.unit_base,
        unit_base_qty: imported.unit_base_qty,
        multipack_count: imported.multipack_count,
        multipack_total_base_qty: imported.multipack_total_base_qty,
      }),
    );

    expect(runtime).toEqual({
      value: imported.unit_price_value,
      unitLabel: imported.unit_price_unit,
    });
  });

  it("runtime fallback zachovává importní price_total i při dalších cenách", () => {
    const imported = derive(90, 6, "ml", 500);
    const runtime = comparableUnitPriceFromOffer(
      offer({
        price_total: 90,
        price_after_sale: 60,
        price_with_loyalty_card: 45,
        has_loyalty_card_price: true,
        pack_qty: 6,
        pack_unit: "ml",
        pack_unit_qty: 500,
        unit_base: imported.unit_base,
        unit_base_qty: imported.unit_base_qty,
        multipack_count: imported.multipack_count,
        multipack_total_base_qty: imported.multipack_total_base_qty,
      }),
    );

    expect(runtime.value).toBe(imported.unit_price_value);
  });

  it("preferuje platnou uloženou cenu před runtime fallbackem", () => {
    const result = comparableUnitPriceFromOffer(
      offer({
        unit_price_value: 30,
        unit_price_unit: "1 l",
        unit_base: "ml",
        unit_base_qty: 500,
        multipack_count: 6,
        multipack_total_base_qty: 3000,
        price_total: 999,
      }),
    );
    expect(result).toEqual({ value: 30, unitLabel: "1 l" });
  });

  it.each([
    ["100 g", 10, "g", 100, 100, "CZK/kg"],
    ["150 g", 15, "g", 150, 100, "CZK/kg"],
    ["500 g", 50, "g", 500, 100, "CZK/kg"],
    ["1 kg", 100, "kg", 1, 100, "CZK/kg"],
    ["250 ml", 25, "ml", 250, 100, "CZK/l"],
    ["500 ml", 50, "ml", 500, 100, "CZK/l"],
    ["1 l", 100, "l", 1, 100, "CZK/l"],
    ["5 ks", 50, "ks", 5, 10, "CZK/ks"],
  ])(
    "normalizuje %s z explicitně zvolené ceny",
    (name, price, unit, qty, expected, label) => {
      const result = comparableUnitPriceForPrice(
        offer({
          extracted_name: `Test ${name}`,
          pack_qty: unit === "ks" ? qty : 1,
          pack_unit: unit,
          pack_unit_qty: unit === "ks" ? 1 : qty,
          unit_base: null,
          unit_base_qty: null,
          multipack_count: null,
          multipack_total_base_qty: null,
        }),
        price,
      );
      expect(result).toEqual({ value: expected, unitLabel: label });
    },
  );

  it("počítá cenu celého multipacku a odmítne rozpor textu se strukturou", () => {
    const multipack = offer({
      extracted_name: "Nápoj 6×500 ml",
      pack_qty: 6,
      pack_unit: "ml",
      pack_unit_qty: 500,
      multipack_count: 6,
      multipack_total_base_qty: 3000,
    });
    expect(comparableUnitPriceForPrice(multipack, 90)).toEqual({
      value: 30,
      unitLabel: "CZK/l",
    });

    const mismatch = offer({
      extracted_name: "Nápoj 500 ml",
      pack_unit: "ml",
      pack_unit_qty: 250,
      unit_base: "ml",
      unit_base_qty: 250,
    });
    expect(hasConsistentComparablePackage(mismatch)).toBe(false);
    expect(comparableUnitPriceForPrice(mismatch, 25)).toEqual({
      value: null,
      unitLabel: null,
    });
  });
});
