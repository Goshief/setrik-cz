import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OfferDetailContextCard } from "@/lib/offerDetailContext";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildOfferDetailViewModel } from "@/lib/offerDetailViewModel";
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
  setrikScoreLabel: "Čekáme na více dat",
  atHistoricalMinimum: false,
} as const;

const baseOffer: OfferRow = {
  id: "101",
  store_id: "albert",
  extracted_name: "Máslo Madeta 250 g",
  normalized_name: "maslo madeta 250 g",
  product_family_key: "maslo-madeta",
  comparable_group_key: "maslo",
  price_total: 39.9,
  price_standard: 59.9,
  price_after_sale: 39.9,
  price_with_loyalty_card: null,
  has_loyalty_card_price: false,
  price_public_blocked: false,
  price_anomaly_flag: false,
  promo_type: "flyer",
  brand: "Madeta",
  category: "Mléčné výrobky",
  pack_qty: 1,
  pack_unit: "g",
  pack_unit_qty: 250,
  unit_base: "g",
  unit_base_qty: 250,
  valid_from: "2026-09-01",
  valid_to: "2026-09-10",
  is_active_today: true,
  is_future: false,
  unit_price_value: 159.6,
  unit_price_unit: "CZK/kg",
  source_type: "leaflet",
  review_status: "published",
  review_reason: null,
};

const vm = buildOfferDetailViewModel(baseOffer, "active", "2026-09-05");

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
    validFrom: "2026-09-01",
    validTo: "2026-09-10",
  };
}

describe("ProductDetailView", () => {
  it("zobrazí kanonický produkt, ceny a pravdivě označený ilustrační obrázek", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProductDetailView, {
        viewModel: vm,
        offers: [card("101", "Albert", 39.9), card("102", "Lidl", 44.9)],
        alternatives: [],
        branches: [],
        canonicalImage: {
          imageUrl: "https://example.com/maslo.png",
          altText: "Máslo",
          imageRole: "representative",
        },
        priceInsight: collectingInsight,
        priceHistorySnapshots: [],
        concreteOfferPath: "/nabidky/maslo-albert-101",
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
    expect(html).toContain("/nabidky/maslo-102");
    expect(html).toContain("Levnější alternativy");
    expect(html).toContain("Historie ceny");
    expect(html).toContain('data-testid="setrik-score"');
    expect(html).toContain("Historie se teprve sbírá");
    expect(html).toContain("Čekáme na více dat");
    expect(html).toContain("Do zásoby nenavrhujeme");
    expect(html).not.toContain("Kup teď");
    expect(html).not.toContain("Počkej");
  });

  it("má pravdivý prázdný stav a nefabrikuje cenové doporučení", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProductDetailView, {
        viewModel: vm,
        offers: [],
        alternatives: [],
        branches: [],
        priceInsight: collectingInsight,
        priceHistorySnapshots: [],
        concreteOfferPath: "/nabidky/maslo-albert-101",
      }),
    );
    expect(html).toContain('data-testid="product-prices-empty"');
    expect(html).toContain("nemáme žádnou bezpečně porovnatelnou");
    expect(html).toContain("Historie se teprve sbírá");
    expect(html).not.toContain("Kup teď");
    expect(html).not.toContain("Počkej");
  });
});
