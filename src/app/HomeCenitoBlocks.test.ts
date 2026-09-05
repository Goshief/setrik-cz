import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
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

describe("HomeCenitoBlocks empty states", () => {
  it("při výpadku backendu nevytváří klientské dotazy a ukáže stabilní stav", () => {
    const html = renderToStaticMarkup(
      createElement(HomeRecommendedProductsBlock, {
        offers: [],
        productCardsByOfferId: {},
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
    const html = renderToStaticMarkup(
      createElement(HomeRecommendedProductsBlock, {
        offers: [],
        productCardsByOfferId: {},
        unavailable: true,
        loading: true,
      }),
    );

    expect(html).toContain('data-home-recommended-state="loading"');
    expect(html).toContain("Načítáme nabídky…");
    expect(html).not.toContain("Aktuální produkty jsou dočasně nedostupné.");
  });

  it("odliší prázdný výsledek databáze od výpadku backendu", () => {
    const html = renderToStaticMarkup(
      createElement(HomeRecommendedProductsBlock, {
        offers: [],
        productCardsByOfferId: {},
        unavailable: false,
      }),
    );

    expect(html).toContain('data-home-recommended-state="empty"');
    expect(html).toContain("V databázi teď nejsou žádné aktuální letákové nabídky.");
    expect(html).not.toContain("Aktuální produkty jsou dočasně nedostupné.");
    expect(html).not.toContain('href="/nabidky/');
  });

  it("vykreslí aktuální produkty z databáze nabídek", () => {
    const html = renderToStaticMarkup(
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
        unavailable: false,
      }),
    );

    expect(html).toContain("Doporučené produkty");
    expect(html).toContain('data-home-recommended-state="server-products"');
    expect(html).toContain("Máslo 250 g");
    expect(html).toContain("Lidl");
    expect(html).toContain("39,9 Kč");
    expect(html).toContain('href="/nabidky/');
  });

  it("Akční letáky vykreslí skutečný leaflet dokument v přístupném carouselu a zachová přesné copy", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, {
        leaflets: [
          {
            id,
            retailerId: "billa",
            retailerName: "Billa",
            title: "Velký leták",
            validFrom: "2026-09-02",
            validTo: "2026-09-08",
            validLabel: "2. 9. 2026–8. 9. 2026",
            pageCount: 40,
            coverHref: `/api/letaky/${id}/cover`,
            href: `/letaky/${id}`,
            sourceUrl: "https://www.billa.cz/akcni-letaky",
            mimeKind: "pdf",
            hasStoredDocument: true,
          },
        ],
      }),
    );

    expect(html).toContain("Akční letáky");
    expect(html).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(html).toContain("Všechny akce");
    expect(html).toContain('href="/letaky"');
    expect(html).toContain(`href="/letaky/${id}"`);
    expect(html).toContain(`/api/letaky/${id}/cover`);
    expect(html).toContain("Billa");
    expect(html).toContain("Velký leták");
    expect(html).toContain("2. 9. 2026–8. 9. 2026");
    expect(html).toContain('data-home-leaflets-state="live"');
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toContain('aria-label="Aktuální akční letáky"');
    expect(html).toContain('aria-label="Předchozí letáky"');
    expect(html).toContain('aria-label="Další letáky"');
    expect(html).toContain('aria-controls="home-leaflet-carousel"');
    expect(html).toContain('id="home-leaflet-carousel"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-roledescription="slide"');
    expect(html).toContain('aria-label="1 z 1: Billa"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Zobrazen leták 1 z 1.");
    expect(html).not.toContain('href="/nabidky/');
    expect(html).not.toContain('href="/obchody/');
    expect(html).not.toMatch(/\d+[,.]\d*\s*Kč/);
  });

  it("prázdné letáky nevyrábějí falešné retailer karty", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, { leaflets: [] }),
    );

    expect(html).toContain('data-home-leaflets-state="empty"');
    expect(html).toContain("Aktuálně nemáme žádný platný leták k zobrazení.");
    expect(html).toContain('href="/letaky"');
    expect(html).not.toContain('aria-label="Předchozí letáky"');
    expect(html).not.toContain('href="/obchody/lidl"');
    expect(html).not.toContain('href="/obchody/kaufland"');
    expect(html).not.toContain('href="/nabidky/');
  });
});
