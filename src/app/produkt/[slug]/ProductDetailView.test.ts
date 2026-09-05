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
  setrikScore: null,
  setrikScoreLabel: "Zatím bez skóre",
  atHistoricalMinimum: false,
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
      id: "1",
      product_family_key: "maslo-250-g",
      comparable_group_key: "maslo",
    },
  },
} as unknown as OfferDetailViewModel;

function card(
  id: string,
  storeName: string,
  price: number,
  sourceType: string,
): OfferDetailContextCard {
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
    promoLabel: sourceType === "leaflet" ? "Letáková akce" : null,
    validFrom: "2026-09-01",
    validTo: "2026-09-08",
    sourceType,
    leafletId: sourceType === "leaflet" ? `leaflet-${id}` : null,
  };
}

describe("ProductDetailView", () => {
  it("oddělí letákové akce od ostatních aktuálních cen", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProductDetailView, {
        viewModel: vm,
        offers: [
          card("1", "Albert", 39.9, "leaflet"),
          card("2", "Lidl", 44.9, "regular"),
        ],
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
    expect(html).toContain('data-testid="leaflet-offers-section"');
    expect(html).toContain('data-testid="current-offers-section"');
    expect(html).toContain("Letákové akce");
    expect(html).toContain("Ostatní aktuální ceny");
    expect(html).toContain("LETÁKOVÁ AKCE");
    expect(html).toContain("AKTUÁLNÍ CENA");
    expect(html).toContain("Platí 2026-09-01–2026-09-08");
    expect(html).toContain("Albert");
    expect(html).toContain("Lidl");
    expect(html).toContain("39,90");
    expect(html).toContain("Ilustrační obrázek produktu");
  });

  it("zobrazí pravdivé prázdné stavy obou sekcí", () => {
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

    expect(html).toContain("nemáme doloženou aktivní letákovou akci");
    expect(html).toContain("nemáme doloženou další aktuální cenu mimo leták");
    expect(html).toContain("Aktuálně nemáme doloženou aktivní cenu");
  });
});
