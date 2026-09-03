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
    expect(html).not.toContain("Načítáme aktuální produkty přímo z databáze nabídek.");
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
    expect(html).not.toContain("Aktuální produkty jsou dočasně nedostupné.");
    expect(html).not.toContain("V databázi teď nejsou žádné aktuální letákové nabídky.");
  });

  it("zobrazí prodejny v Akčních letácích, když není dostupný feed nabídek", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, { offers: [] }),
    );

    expect(html).toContain("Akční letáky");
    expect(html).toContain('data-home-leaflets-state="fallback"');
    expect(html).toContain('href="/akce"');
    expect(html).toContain('href="/obchody/lidl"');
    expect(html).toContain('href="/obchody/kaufland"');
    expect(html).toContain('href="/obchody/billa"');
    expect(html).toContain('href="/obchody/albert"');
    expect(html).toContain("Zobrazit akce");
    expect(html).not.toContain('href="/nabidky/');
    expect(html).not.toMatch(/\d+[,.]\d*\s*Kč/);
  });
});
