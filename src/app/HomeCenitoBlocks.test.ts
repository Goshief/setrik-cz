import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ShoppingListProvider } from "@/hooks/useShoppingList";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { describe, expect, it, vi } from "vitest";
import {
  HomeLeafletsBlock,
  HomeRecommendedProductsBlock,
} from "./HomeCenitoBlocks";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => createElement("a", { href, ...props }, children),
}));

function renderHomeBlock(element: ReactNode): string {
  return renderToStaticMarkup(createElement(ShoppingListProvider, null, element));
}

describe("HomeCenitoBlocks empty states", () => {
  it("při výpadku backendu nevytváří klientské dotazy a ukáže stabilní stav", () => {
    const html = renderHomeBlock(
      createElement(HomeRecommendedProductsBlock, {
        offers: [],
        productCardsByOfferId: {},
        statusDateYmd: "2026-09-22",
        unavailable: true,
      }),
    );

    expect(html).toContain("Doporučené produkty");
    expect(html).toContain("Výběr aktuálních produktů přímo z databáze nabídek.");
    expect(html).toContain('data-home-recommended-state="backend-unavailable"');
    expect(html).toContain("Aktuální produkty jsou dočasně nedostupné.");
    expect(html).not.toContain("Doporučený výběr:");
    expect(html).not.toContain("Máslo");
    expect(html).not.toContain("Sýr");
    expect(html).not.toContain("product-types/butter.png");
    expect(html).not.toContain('href="/nabidky/');
  });

  it("během načítání z API neukáže falešný výpadek backendu", () => {
    const html = renderHomeBlock(
      createElement(HomeRecommendedProductsBlock, {
        offers: [],
        productCardsByOfferId: {},
        statusDateYmd: "2026-09-22",
        unavailable: true,
        loading: true,
      }),
    );

    expect(html).toContain('data-home-recommended-state="loading"');
    expect(html).toContain("Načítáme nabídky…");
    expect(html).not.toContain("Aktuální produkty jsou dočasně nedostupné.");
    expect(html).not.toContain("Načítáme aktuální produkty přímo z databáze nabídek.");
  });

  it("odliší prázdný výsledek databáze od výpadku backendu", () => {
    const html = renderHomeBlock(
      createElement(HomeRecommendedProductsBlock, {
        offers: [],
        productCardsByOfferId: {},
        statusDateYmd: "2026-09-22",
        unavailable: false,
      }),
    );

    expect(html).toContain('data-home-recommended-state="empty"');
    expect(html).toContain("V databázi teď nejsou žádné aktuální letákové nabídky.");
    expect(html).not.toContain("Aktuální produkty jsou dočasně nedostupné.");
    expect(html).not.toContain('href="/nabidky/');
  });

  it("vykreslí aktuální produkty z databáze nabídek", () => {
    const html = renderHomeBlock(
      createElement(HomeRecommendedProductsBlock, {
        offers: [
          {
            id: "42",
            store_id: "lidl",
            extracted_name: "Máslo 250 g",
            normalized_name: "maslo 250 g",
            product_name: "Máslo 250 g",
            store_name: "Lidl",
            price_after_sale: 39.9,
            price_total: 49.9,
            brand: null,
            category: "Mléčné",
            unit_price_value: 159.6,
            unit_price_unit: "CZK/kg",
            review_status: "published",
            review_reason: null,
            approved_image_key: "butter.png",
          },
        ],
        productCardsByOfferId: {},
        statusDateYmd: "2026-09-22",
        unavailable: false,
      }),
    );

    expect(html).toContain("Doporučené produkty");
    expect(html).toContain('data-home-offers-state="live"');
    expect(html).toContain('aria-label="Doporučené produkty"');
    expect(html).toContain("Máslo");
    expect(html).toContain("Lidl");
    expect(html).toContain("39,90 Kč");
    expect(html).toContain('href="/nabidky/');
    expect(html).not.toContain("Aktuální produkty jsou dočasně nedostupné.");
    expect(html).not.toContain("V databázi teď nejsou žádné aktuální letákové nabídky.");
  });

  it("shows the same product layout with a sponsored badge and BILLA's map color for an explicit paid placement", () => {
    const html = renderHomeBlock(
      createElement(HomeRecommendedProductsBlock, {
        offers: [{
          id: "501",
          store_id: "billa",
          extracted_name: "Máslo 250 g",
          normalized_name: "maslo 250 g",
          price_total: 39.9,
          brand: null,
          category: null,
          unit_price_value: null,
          unit_price_unit: null,
          review_status: "published",
          review_reason: null,
          editorial_sponsored: true,
        }],
        productCardsByOfferId: {},
        statusDateYmd: "2026-09-22",
      }),
    );
    expect(html).toContain('data-sponsored="true"');
    expect(html).toContain("SPONZOROVÁNO");
    expect(html).toContain("--retailer-color:#f2b705");
    expect(html).toContain("Máslo");
    expect(html).toContain("39,90 Kč");
    expect(html).toContain('href="/nabidky/');
  });

  it("shows organic products in the same retailer palette without inventing an advertising label", () => {
    const html = renderHomeBlock(
      createElement(HomeRecommendedProductsBlock, {
        offers: [{
          id: "502",
          store_id: "lidl",
          extracted_name: "Banány",
          normalized_name: "banany",
          price_total: 21.9,
          brand: null,
          category: null,
          unit_price_value: null,
          unit_price_unit: null,
          review_status: "published",
          review_reason: null,
        }],
        productCardsByOfferId: {},
        statusDateYmd: "2026-09-22",
      }),
    );
    expect(html).toContain("--retailer-color:#1856a8");
    expect(html).not.toContain("SPONZOROVÁNO");
    expect(html).not.toContain('data-sponsored="true"');
  });

  it("ukáže prázdný stav Akčních letáků, když žádný platný leták není", () => {
    const html = renderHomeBlock(
      createElement(HomeLeafletsBlock, { leaflets: [] }),
    );

    expect(html).toContain("Akční letáky");
    expect(html).toContain('data-home-leaflets-state="empty"');
    expect(html).toContain('href="/letaky"');
    expect(html).toContain("Aktuálně nemáme žádný platný leták k zobrazení.");
    expect(html).not.toContain('href="/nabidky/');
    expect(html).not.toContain('href="/obchody/');
  });
  it("zobrazí samostatně tři současná vydání BILLA", () => {
    const ids = [
      "47394188-866c-4470-97eb-43fb6d5af057",
      "666db607-3df4-416c-bf74-6001ecb9d75f",
      "37574fa8-9d55-42b0-bb5e-1780a8a6f9e5",
    ];
    const billaLeaflets: ActiveLeaflet[] = ids.map((id, index) => ({
      id,
      retailerId: "billa",
      retailerName: "BILLA",
      title: `BILLA katalog ${index + 1}`,
      validFrom: "2026-09-01",
      validTo: "2026-09-29",
      validLabel: "1. 9.–29. 9.",
      pageCount: 13,
      coverHref: `/api/letaky/${id}/cover`,
      href: `/letaky/${id}`,
      sourceUrl: null,
      mimeKind: "pdf",
      hasStoredDocument: true,
    }));
    const newerLeaflets: ActiveLeaflet[] = Array.from({ length: 10 }, (_, index) => ({
      ...billaLeaflets[0],
      id: `other-${index}`,
      retailerId: "lidl",
      retailerName: "Lidl",
      title: `Lidl katalog ${index + 1}`,
      href: `/letaky/other-${index}`,
      coverHref: null,
    }));
    const html = renderHomeBlock(createElement(HomeLeafletsBlock, { leaflets: [...newerLeaflets, ...billaLeaflets] }));
    expect(html).toContain('data-home-leaflets-state="live"');
    for (const [index, id] of ids.entries()) {
      expect(html).toContain(`href="/letaky/${id}"`);
      expect(html).toContain(`BILLA katalog ${index + 1}`);
    }
    expect((html.match(/href="\/letaky\/[0-9a-f-]+"/g) ?? [])).toHaveLength(3);
  });

});
