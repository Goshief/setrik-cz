import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import { selectSafeProductAlternatives } from "@/lib/fetchProductAlternatives";

const TODAY = "2026-08-27";
function offer(id: string, overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id,
    store_id: "albert",
    extracted_name: "Máslo Madeta 250 g",
    normalized_name: "Máslo Madeta",
    product_family_key: "maslo-madeta",
    comparable_group_key: "maslo|82-procent",
    price_total: 49.9,
    price_standard: 59.9,
    brand: "Madeta",
    category: "Mléčné výrobky",
    pack_qty: 250,
    pack_unit: "g",
    pack_unit_qty: 250,
    unit_base: "g",
    unit_base_qty: 250,
    valid_from: "2026-08-20",
    valid_to: "2026-08-31",
    unit_price_value: 199.6,
    unit_price_unit: "CZK/kg",
    review_status: "approved",
    review_reason: null,
    ...overrides,
  };
}

describe("selectSafeProductAlternatives", () => {
  it("oddělí skutečnou alternativu od stejného produktu a cizí kategorie", () => {
    const result = selectSafeProductAlternatives(
      offer("1"),
      [
        offer("2", { store_id: "lidl" }),
        offer("3", {
          store_id: "penny",
          extracted_name: "Máslo privátní 250 g",
          normalized_name: "Máslo privátní",
          product_family_key: "maslo-privatni",
          brand: "Penny",
          price_total: 39.9,
        }),
        offer("4", {
          extracted_name: "Tuk na pečení 250 g",
          normalized_name: "Tuk na pečení",
          product_family_key: "tuk-peceni",
          category: "Trvanlivé potraviny",
        }),
      ],
      TODAY,
    );
    expect(result.map((item) => item.offerId)).toEqual(["3"]);
  });

  it("vrátí prázdný výsledek bez comparable group shody", () => {
    const result = selectSafeProductAlternatives(
      offer("1"),
      [offer("2", { comparable_group_key: "margarin" })],
      TODAY,
    );
    expect(result).toEqual([]);
  });
});
