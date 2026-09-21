import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";
import { OfferDetailHero } from "./OfferDetailHero";

vi.mock("./OfferDetailShoppingControls", () => ({
  OfferDetailShoppingControls: () =>
    createElement("div", { "data-shopping-test": "true" }, "SHOPPING"),
}));

function viewModel(
  overrides: Partial<OfferDetailViewModel> = {},
): OfferDetailViewModel {
  const base: OfferDetailViewModel = {
    identity: {
      offerId: "330",
      canonicalSlug: "maslo-250-g-albert-330",
      canonicalPath: "/nabidky/maslo-250-g-albert-330",
      storeId: "albert",
      storeName: "Albert",
      name: "Máslo",
      packaging: "250 g",
      brand: "Albert",
      category: "Mléčné výrobky",
      imageUrl: "https://example.test/maslo.png",
      imageFallbackUrl: null,
      imageConfidence: "exact",
      imageSource: "approved_product_asset",
    },
    pricing: {
      mainPriceKc: 46.9,
      referencePriceKc: 61.9,
      savingsKc: 15,
      savingsPercent: 24,
      unitPriceKc: 187.6,
      unitLabel: "Kč / kg",
      loyaltyPriceKc: null,
      promoLabel: "Akční cena",
    },
    validity: {
      validFrom: "2026-05-08",
      validTo: "2026-07-31",
      endsToday: false,
      status: "active",
    },
    trust: {
      sourceLabel: null,
      sourceUrl: null,
      updatedAt: null,
    },
    shopping: {
      offer: {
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
      },
      listKey: "p:330:albert:máslo",
    },
    availability: {
      hasPriceHistory: false,
      canCompareSameProduct: false,
      hasTrustedSourceUrl: false,
    },
  };
  return {
    ...base,
    ...overrides,
    identity: { ...base.identity, ...overrides.identity },
    pricing: { ...base.pricing, ...overrides.pricing },
    validity: { ...base.validity, ...overrides.validity },
    trust: { ...base.trust, ...overrides.trust },
    shopping: { ...base.shopping, ...overrides.shopping },
    availability: { ...base.availability, ...overrides.availability },
  };
}

describe("OfferDetailHero", () => {
  it("vykreslí doloženou identitu a cenový blok v hierarchii mockupu", () => {
    const html = renderToStaticMarkup(
      createElement(OfferDetailHero, {
        viewModel: viewModel(),
        expired: false,
      }),
    );

    expect(html).toContain("data-testid=\"offer-detail-hero\"");
    expect(html).toContain("<h1>Máslo</h1>");
    expect(html).toContain("250 g");
    expect(html).toContain("Albert");
    expect(html).toContain("Akční cena");
    expect(html).toContain("46,90 Kč");
    expect(html).toContain("Běžně");
    expect(html).toContain("61,90 Kč");
    expect(html).toContain("Orientační rozdíl 15 Kč (24 %)");
    expect(html).not.toContain("Ušetříte 15 Kč (24 %)");
    expect(html).toContain("187,60 Kč / kg");
    expect(html).toContain("Mléčné výrobky");
    expect(html).toContain("SHOPPING");
    expect(html).not.toContain("0.25 0.25 kg");
  });

  it("nevymýšlí zdroj, aktualizaci, loyalty ani budoucí sekce", () => {
    const html = renderToStaticMarkup(
      createElement(OfferDetailHero, {
        viewModel: viewModel({
          identity: {
            brand: null,
            category: null,
            imageUrl: null,
            imageFallbackUrl: null,
            imageConfidence: "missing",
            imageSource: "none",
          } as OfferDetailViewModel["identity"],
          pricing: {
            referencePriceKc: null,
            savingsKc: null,
            savingsPercent: null,
            unitPriceKc: null,
            unitLabel: null,
            loyaltyPriceKc: null,
            promoLabel: null,
          } as OfferDetailViewModel["pricing"],
        }),
        expired: false,
      }),
    );

    expect(html).toContain("offer-detail-image-placeholder");
    expect(html).not.toContain("Zdroj:");
    expect(html).not.toContain("Aktualizováno");
    expect(html).not.toContain("Zobrazit leták");
    expect(html).not.toContain("Klubová cena");
    expect(html).not.toContain("Vývoj ceny");
    expect(html).not.toContain("Stejný produkt");
    expect(html).not.toContain("Související nabídky");
  });

  it("označí obecný katalogový obrázek v alternativním textu jako ilustrační", () => {
    const html = renderToStaticMarkup(
      createElement(OfferDetailHero, {
        viewModel: viewModel({
          identity: {
            ...viewModel().identity,
            imageUrl: null,
            imageFallbackUrl: "https://example.test/maslo.png",
            imageConfidence: "product_type",
            imageSource: "inferred_product_type",
          },
        }),
        expired: false,
      }),
    );

    expect(html).toContain(
      'alt="Ilustrační obrázek produktu: Máslo 250 g"',
    );
    expect(html).toContain("Ilustrační foto");
  });

  it("u expirované nabídky nezobrazí nákupní ovládání", () => {
    const html = renderToStaticMarkup(
      createElement(OfferDetailHero, {
        viewModel: viewModel({
          validity: {
            validFrom: "2026-01-01",
            validTo: "2026-01-31",
            endsToday: false,
            status: "expired",
          },
        }),
        expired: true,
      }),
    );

    expect(html).toContain("Nabídka skončila");
    expect(html).toContain("nelze přidat jako aktuální nákup");
    expect(html).not.toContain("SHOPPING");
  });

  it("zobrazí zdrojový odkaz jen při explicitně důvěryhodném kontraktu", () => {
    const html = renderToStaticMarkup(
      createElement(OfferDetailHero, {
        viewModel: viewModel({
          trust: {
            sourceLabel: "Leták",
            sourceUrl: "https://example.test/letak",
            updatedAt: "2026-07-27",
          },
          availability: {
            hasPriceHistory: false,
            canCompareSameProduct: false,
            hasTrustedSourceUrl: true,
          },
        }),
        expired: false,
      }),
    );

    expect(html).toContain("Zdroj: Leták");
    expect(html).toContain("Aktualizováno 27.07.2026");
    expect(html).toContain('href="https://example.test/letak"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Zobrazit leták");
  });

  it("nevykreslí externí zdroj s jiným protokolem než HTTPS", () => {
    const html = renderToStaticMarkup(
      createElement(OfferDetailHero, {
        viewModel: viewModel({
          trust: {
            sourceLabel: "Leták",
            sourceUrl: "javascript:alert(1)",
            updatedAt: "2026-07-27",
          },
          availability: {
            hasPriceHistory: false,
            canCompareSameProduct: false,
            hasTrustedSourceUrl: true,
          },
        }),
        expired: false,
      }),
    );

    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("Zobrazit leták");
  });
});
