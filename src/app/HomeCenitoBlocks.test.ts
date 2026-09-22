import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ShoppingListProvider } from "@/hooks/useShoppingList";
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

  it("shows three different BILLA flyer editions rather than one retailer card", () => {
    const leaflets = [1, 2, 3].map((n) => ({
      id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
      retailerId: "billa",
      retailerName: "BILLA",
      title: `BILLA katalog ${n}`,
      validFrom: "2026-09-02",
      validTo: "2026-09-29",
      validLabel: "2. 9.–29. 9. 2026",
      pageCount: n * 2,
      coverHref: `/api/letaky/${n}/cover`,
      href: `/letaky/${n}`,
      sourceUrl: null,
      mimeKind: "pdf" as const,
      hasStoredDocument: true,
    }));
    const html = renderHomeBlock(createElement(HomeLeafletsBlock, { leaflets }));
    expect(html).toContain('data-home-leaflets-state="live"');
    expect(html.match(/class="[^"]*leafletCard[^"]*"/g)).toHaveLength(3);
    for (const n of [1, 2, 3]) expect(html).toContain(`BILLA katalog ${n}`);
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
});
