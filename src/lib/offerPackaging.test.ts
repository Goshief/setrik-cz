import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  formatOfferNameWithPackaging,
  formatOfferPackaging,
  getOfferPackagingPresentation,
} from "@/lib/offerPackaging";

function offer(overrides: Partial<OfferRow>): OfferRow {
  return {
    id: "1",
    store_id: "albert",
    extracted_name: "Produkt",
    normalized_name: "produkt",
    brand: null,
    category: null,
    price_total: 10,
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
    ...overrides,
  };
}

describe("formatOfferPackaging", () => {
  it.each([
    [0.1, 0.1, "kg", "100 g"],
    [0.2, 0.2, "kg", "200 g"],
    [0.25, 0.25, "kg", "250 g"],
    [0.5, 0.5, "kg", "500 g"],
    [1, 1, "kg", "1 kg"],
    [1.5, 1.5, "kg", "1,5 kg"],
    [1, 1, "ks", "1 ks"],
    [0.18, 0.18, "kg", "180 g"],
    [1, 1, "l", "1 l"],
  ])(
    "neskládá duplicitní pack_qty=%s a pack_unit_qty=%s %s",
    (packQty, unitQty, unit, expected) => {
      expect(
        formatOfferPackaging(
          offer({
            pack_qty: packQty,
            pack_unit_qty: unitQty,
            pack_unit: unit,
          }),
        ),
      ).toBe(expected);
    },
  );

  it("zachová skutečný multipack", () => {
    expect(
      formatOfferPackaging(
        offer({
          pack_qty: 6,
          pack_unit_qty: 500,
          pack_unit: "ml",
        }),
      ),
    ).toBe("6 × 500 ml");
  });

  it("nevymýšlí balení bez doloženého množství", () => {
    expect(formatOfferPackaging(offer({ pack_unit: "kg" }))).toBeNull();
  });

  it("vrací čistý název a normalizované balení jako oddělené údaje", () => {
    const row = offer({
      extracted_name: "Čokoláda mléčná 100 g",
      pack_qty: 0.1,
      pack_unit_qty: 0.1,
      pack_unit: "kg",
    });

    expect(getOfferPackagingPresentation(row)).toEqual({
      name: "Čokoláda mléčná",
      packaging: "100 g",
    });
    expect(formatOfferNameWithPackaging(row)).toBe(
      "Čokoláda mléčná · 100 g",
    );
  });
});
