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

  it("zobrazí prázdný stav letáků bez falešných karet Lidl/Kaufland/Billa/Albert", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, { leaflets: [], state: "empty" }),
    );

    expect(html).toContain("Akční letáky");
    expect(html).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(html).toContain('data-home-leaflets-state="empty"');
    expect(html).toContain('href="/letaky"');
    expect(html).toContain("Všechny akce");
    expect(html).not.toContain("Všechny letáky");
    expect(html).not.toContain('href="/akce"');
    expect(html).not.toContain("/obchody/");
    expect(html).not.toContain('href="/obchody/lidl"');
    expect(html).not.toContain('href="/obchody/kaufland"');
    expect(html).not.toContain('href="/obchody/billa"');
    expect(html).not.toContain('href="/obchody/albert"');
    expect(html).not.toContain("Zobrazit akce");
    expect(html).not.toContain('href="/nabidky/');
    expect(html).not.toMatch(/\d+[,.]\d*\s*Kč/);
  });

  it("při výpadku letáků ukáže error stav bez falešných karet obchodů", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, { leaflets: [], state: "unavailable" }),
    );

    expect(html).toContain("Akční letáky");
    expect(html).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(html).toContain("Všechny akce");
    expect(html).toContain('href="/letaky"');
    expect(html).toContain('data-home-leaflets-state="unavailable"');
    expect(html).not.toContain("Všechny letáky");
    expect(html).not.toContain("/obchody/");
    expect(html).not.toContain('href="/nabidky/');
    expect(html).not.toContain('href="/akce"');
    expect(html).not.toMatch(/\d+(?:[.,]\d+)?\s*Kč/);
    expect(html).not.toContain("leafletGrid");
  });

  it("karta skutečného letáku vede na /letaky/[uuid] a bez cover použije placeholder obchodu", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, {
        state: "live",
        leaflets: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            retailerId: "lidl",
            retailerName: "Lidl",
            title: "Lidl: akční leták",
            validFrom: "2026-09-01",
            validTo: "2026-09-07",
            validLabel: "01.09.2026–07.09.2026",
            href: "/letaky/11111111-1111-4111-8111-111111111111",
            coverHref: null,
            sourceUrl: "https://www.lidl.cz/letak.pdf",
            pageCount: 8,
            mimeKind: "pdf",
            hasStoredDocument: true,
          },
        ],
      }),
    );

    expect(html).toContain("Akční letáky");
    expect(html).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(html).toContain('data-home-leaflets-state="live"');
    expect(html).toContain('href="/letaky"');
    expect(html).toContain("Všechny akce");
    expect(html).toContain('href="/letaky/11111111-1111-4111-8111-111111111111"');
    expect(html).toContain("Lidl");
    expect(html).toContain("Lidl: akční leták");
    expect(html).toContain("01.09.2026–07.09.2026");
    expect(html).toContain("leafletFallback");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("Všechny letáky");
    expect(html).not.toContain("/obchody/");
    expect(html).not.toContain('href="/nabidky/');
    expect(html).not.toContain('href="/akce"');
    expect(html).not.toMatch(/\d+(?:[.,]\d+)?\s*Kč/);
  });

  it("karta s coverHref ukáže cover/první stránku a pořád vede na /letaky/[uuid]", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, {
        state: "live",
        leaflets: [
          {
            id: "22222222-2222-4222-8222-222222222222",
            retailerId: "albert",
            retailerName: "Albert",
            title: "Albert: akční leták",
            validFrom: "2026-09-01",
            validTo: "2026-09-07",
            validLabel: "01.09.2026–07.09.2026",
            href: "/letaky/22222222-2222-4222-8222-222222222222",
            coverHref: "/api/letaky/22222222-2222-4222-8222-222222222222/cover",
            sourceUrl: "https://www.albert.cz/letak.jpg",
            pageCount: 1,
            mimeKind: "image",
            hasStoredDocument: true,
          },
        ],
      }),
    );

    expect(html).toContain("Akční letáky");
    expect(html).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(html).toContain("Všechny akce");
    expect(html).toContain('href="/letaky"');
    expect(html).toContain('href="/letaky/22222222-2222-4222-8222-222222222222"');
    expect(html).toContain('src="/api/letaky/22222222-2222-4222-8222-222222222222/cover"');
    expect(html).toContain("Albert");
    expect(html).toContain("Albert: akční leták");
    expect(html).toContain("01.09.2026–07.09.2026");
    expect(html).not.toContain("leafletFallback");
    expect(html).not.toContain("/obchody/");
    expect(html).not.toContain('href="/nabidky/');
    expect(html).not.toContain('href="/akce"');
    expect(html).not.toMatch(/\d+(?:[.,]\d+)?\s*Kč/);
  });

  it("živá karta PDF letáku bere náhled z /api/letaky/[id]/cover", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, {
        state: "live",
        leaflets: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            retailerId: "lidl",
            retailerName: "Lidl",
            title: "Lidl: akční leták",
            validFrom: "2026-09-01",
            validTo: "2026-09-07",
            validLabel: "01.09.2026–07.09.2026",
            href: "/letaky/11111111-1111-4111-8111-111111111111",
            coverHref: "/api/letaky/11111111-1111-4111-8111-111111111111/cover",
            sourceUrl: "https://www.lidl.cz/letak.pdf",
            pageCount: 8,
            mimeKind: "pdf",
            hasStoredDocument: true,
          },
        ],
      }),
    );

    expect(html).toContain('src="/api/letaky/11111111-1111-4111-8111-111111111111/cover"');
    expect(html).toContain('href="/letaky/11111111-1111-4111-8111-111111111111"');
    expect(html).not.toContain("leafletFallback");
    expect(html).not.toContain("/obchody/");
  });
});
