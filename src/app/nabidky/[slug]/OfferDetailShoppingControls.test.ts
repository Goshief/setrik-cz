import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import { OfferDetailShoppingControls } from "./OfferDetailShoppingControls";

const shopping = vi.hoisted(() => ({
  entries: [] as Array<{ listKey: string; quantity: number }>,
  addProductFromOffer: vi.fn(),
  incrementQuantity: vi.fn(),
  decrementQuantity: vi.fn(),
  removeEntry: vi.fn(),
}));

vi.mock("@/hooks/useShoppingList", () => ({
  useShoppingList: () => shopping,
}));

const offer: OfferRow = {
  id: "330",
  store_id: "albert",
  extracted_name: "Máslo 250 g",
  normalized_name: "maslo 250 g",
  price_total: 46.9,
  brand: "Albert",
  category: "Mléčné výrobky",
  unit_price_value: 187.6,
  unit_price_unit: "CZK/kg",
  review_status: "published",
  review_reason: null,
};

describe("OfferDetailShoppingControls", () => {
  beforeEach(() => {
    shopping.entries = [];
    shopping.addProductFromOffer.mockReset();
    shopping.incrementQuantity.mockReset();
    shopping.decrementQuantity.mockReset();
    shopping.removeEntry.mockReset();
  });

  it("před přidáním ukáže quantity 1 a aktivní CTA", () => {
    const html = renderToStaticMarkup(
      createElement(OfferDetailShoppingControls, {
        offer,
        listKey: "p:330:albert:máslo",
      }),
    );

    expect(html).toContain("1 ks");
    expect(html).toContain("Přidat do seznamu");
    expect(html).not.toContain("Odebrat ze seznamu");
    expect(html).toContain('aria-label="Zvýšit množství" disabled=""');
  });

  it("po přidání použije skutečnou quantity stejného listKey", () => {
    shopping.entries = [
      { listKey: "p:330:albert:máslo", quantity: 2 },
    ];
    const html = renderToStaticMarkup(
      createElement(OfferDetailShoppingControls, {
        offer,
        listKey: "p:330:albert:máslo",
      }),
    );

    expect(html).toContain("2 ks");
    expect(html).toContain("V seznamu");
    expect(html).toContain("Odebrat ze seznamu");
    expect(html).not.toContain('aria-label="Zvýšit množství" disabled=""');
  });
});
