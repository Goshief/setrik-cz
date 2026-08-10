import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OfferDetailContext } from "@/lib/offerDetailContext";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";
import { OfferDetailSections } from "./OfferDetailSections";

const viewModel = {
  identity: {
    offerId: "362",
    canonicalSlug: "banany-1-kg-albert-362",
    canonicalPath: "/nabidky/banany-1-kg-albert-362",
    storeId: "albert",
    storeName: "Albert",
    name: "Banány",
    packaging: "1 kg",
    brand: null,
    category: "Ovoce a zelenina",
    imageUrl: null,
    imageConfidence: "missing",
    imageSource: "none",
  },
  pricing: {
    mainPriceKc: 29.9,
    referencePriceKc: 39.9,
    savingsKc: 10,
    savingsPercent: 25,
    unitPriceKc: 29.9,
    unitLabel: "Kč / kg",
    loyaltyPriceKc: null,
    promoLabel: "Letáková akce",
  },
  validity: {
    validFrom: "2026-08-01",
    validTo: "2026-08-31",
    endsToday: false,
    status: "active",
  },
  trust: { sourceLabel: null, sourceUrl: null, updatedAt: null },
  shopping: { offer: { id: "362" }, listKey: "p:362:albert:banany" },
  availability: {
    hasPriceHistory: false,
    canCompareSameProduct: false,
    hasTrustedSourceUrl: false,
  },
} as OfferDetailViewModel;

const card = {
  offerId: "62",
  canonicalPath: "/nabidky/banany-1-kg-lidl-62",
  storeName: "Lidl",
  name: "Banány",
  packaging: "1 kg",
  imageUrl: null,
  imageConfidence: "missing",
  imageSource: "none",
  mainPriceKc: 27.9,
  referencePriceKc: 37.9,
  savingsKc: 10,
  savingsPercent: 26,
  unitPriceKc: 27.9,
  unitLabel: "Kč / kg",
  loyaltyPriceKc: 24.9,
  promoLabel: "Zákaznická karta",
  validFrom: "2026-08-01",
  validTo: "2026-08-31",
} satisfies OfferDetailContext["comparableOffers"][number];

describe("OfferDetailSections", () => {
  it("vykreslí porovnání stejného produktu se všemi doloženými údaji a odkazem", () => {
    const html = renderToStaticMarkup(
      React.createElement(OfferDetailSections, {
        viewModel,
        context: { comparableOffers: [card] },
      }),
    );

    expect(html).toContain("Porovnání stejného produktu");
    expect(html).toContain(
      "Aktuální ceny stejného produktu a srovnatelného balení v jednotlivých obchodech.",
    );
    expect(html).toContain("Banány");
    expect(html).toContain("Lidl");
    expect(html).toContain("Běžně");
    expect(html).toContain("Úspora");
    expect(html).toContain("Klubová cena");
    expect(html).toContain("Zákaznická karta");
    expect(html).toContain("Od 01.08.2026 · do 31.08.2026");
    expect(html).toContain("/nabidky/banany-1-kg-lidl-62");
    expect(html).not.toContain("Související nabídky");
  });

  it("vykreslí korektní prázdný stav bez produktů stejné kategorie", () => {
    const html = renderToStaticMarkup(
      React.createElement(OfferDetailSections, {
        viewModel,
        context: { comparableOffers: [] },
      }),
    );

    expect(html).toContain("Porovnání stejného produktu");
    expect(html).toContain("nemáme jinou aktivní nabídku stejného produktu");
    expect(html).not.toContain("Rajčata");
    expect(html).not.toContain("Paprika");
    expect(html).not.toContain("offer-plan-link");
  });
});
