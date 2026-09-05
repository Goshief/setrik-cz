import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OfferDetailContextCard } from "@/lib/offerDetailContext";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";
import { ProductDetailView } from "./ProductDetailView";

const collectingInsight = {
  recommendation: "collecting",
  label: "Historie se teprve sbírá",
  explanation: "Pro doporučení potřebujeme více dat.",
  confidence: "none",
  currentPrice: 39.9,
  minimumPrice: null,
  medianPrice: null,
  maximumPrice: null,
  snapshotCount: 1,
  observationDays: 1,
  historySpanDays: 0,
  stockUpEligible: false,
  stockUpNote: "Do zásoby nenavrhujeme bez doložené trvanlivosti produktu.",
} as const;

const vm = {
  identity: {
    name: "Máslo",
    packaging: "250 g",
    brand: "Madeta",
    category: "Mléčné výrobky",
  },
  shopping: {
    offer: {
      id: "fixture-offer",
      product_family_key: "butter",
      comparable_group_key: "butter",
    },
    listKey: "fixture-offer",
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
  it("zobrazí kanonický produkt, ceny a pravdivě označený ilustrační obrázek", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProductDetailView, {
        viewModel: vm,
        offers: [card("1", "Albert", 39.9), card("2", "Lidl", 44.9)],
        alternatives: [],
        branches: [],
        canonicalImage: {
          imageUrl: "https://example.com/maslo.png",
          altText: "Máslo",
          imageRole: "representative",
        },
        priceInsight: collectingInsight,
        priceHistorySnapshots: [],
        concreteOfferPath: "/nabidky/maslo-albert-1",
      }),
    );
    expect(html).toContain('data-testid="canonical-product-page"');
    expect(html).toContain('data-testid="canonical-product-image"');
    expect(html).toContain("https://example.com/maslo.png");
    expect(html).toContain("Ilustrační obrázek produktu");
    expect(html).toContain("Ceny stejného produktu");
    expect(html).toContain("Albert");
    expect(html).toContain("Lidl");
    expect(html).toContain("39,90");
    expect(html).toContain("bez falešných záměn");
    expect(html).toContain("/nabidky/maslo-2");
    expect(html).toContain("Bezpečné alternativy");
    expect(html).toContain("Nastavte přesnou polohu");
    expect(html).toContain("Historie ceny");
    expect(html).toContain("Historie se teprve sbírá");
    expect(html).toContain("Do zásoby nenavrhujeme");
  });

  it("má pravdivý prázdný stav", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProductDetailView, {
        viewModel: vm,
        offers: [],
        alternatives: [],
        branches: [],
        priceInsight: collectingInsight,
        priceHistorySnapshots: [],
        concreteOfferPath: "/nabidky/maslo-albert-1",
      }),
    );
    expect(html).toContain('data-testid="product-prices-empty"');
    expect(html).toContain("nemáme žádnou bezpečně porovnatelnou");
  });
});
