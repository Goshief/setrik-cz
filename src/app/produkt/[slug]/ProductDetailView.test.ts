import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OfferDetailContextCard } from "@/lib/offerDetailContext";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";
import { ProductDetailView } from "./ProductDetailView";

const vm = {
  identity: {
    name: "Máslo",
    packaging: "250 g",
    brand: "Madeta",
    category: "Mléčné výrobky",
  },
} as OfferDetailViewModel;

function card(id: string, storeName: string, price: number): OfferDetailContextCard {
  return {
    offerId: id,
    canonicalPath: `/nabidky/maslo-${id}`,
    storeId: storeName.toLowerCase(),
    storeName,
    name: "Máslo",
    packaging: "250 g",
    imageUrl: null,
    imageConfidence: "missing",
    imageSource: "none",
    mainPriceKc: price,
    referencePriceKc: 59.9,
    savingsKc: 10,
    savingsPercent: 17,
    unitPriceKc: price * 4,
    unitLabel: "Kč / kg",
    loyaltyPriceKc: null,
    promoLabel: "Letáková akce",
    validFrom: "2026-08-20",
    validTo: "2026-08-31",
  };
}

describe("ProductDetailView", () => {
  it("zobrazí kanonický produkt a ceny více obchodů bez označení alternativ za shodu", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProductDetailView, {
        viewModel: vm,
        offers: [card("1", "Albert", 39.9), card("2", "Lidl", 44.9)],
        alternatives: [],
        branches: [],
        concreteOfferPath: "/nabidky/maslo-albert-1",
      }),
    );
    expect(html).toContain('data-testid="canonical-product-page"');
    expect(html).toContain("Ceny stejného produktu");
    expect(html).toContain("Albert");
    expect(html).toContain("Lidl");
    expect(html).toContain("39,90");
    expect(html).toContain("bez falešných záměn");
    expect(html).toContain("/nabidky/maslo-2");
    expect(html).toContain("Bezpečné alternativy");
    expect(html).toContain("Nastavte přesnou polohu");
  });

  it("má pravdivý prázdný stav", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProductDetailView, {
        viewModel: vm,
        offers: [],
        alternatives: [],
        branches: [],
        concreteOfferPath: "/nabidky/maslo-albert-1",
      }),
    );
    expect(html).toContain('data-testid="product-prices-empty"');
    expect(html).toContain("nemáme žádnou bezpečně porovnatelnou");
  });
});
