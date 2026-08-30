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

vi.mock("@/lib/homeLeaflets", () => ({
  fetchHomeLeafletPreviews: vi.fn(async () => []),
}));

describe("HomeCenitoBlocks empty states", () => {
  it("při výpadku backendu nevytváří klientské dotazy a ukáže stabilní stav", () => {
    const html = renderToStaticMarkup(
      createElement(HomeRecommendedProductsBlock, {
        offers: [],
        productCardsByOfferId: {},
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

  it("zobrazí prodejny v Akčních letácích, když není dostupný feed nabídek", async () => {
    const leafletBlock = await HomeLeafletsBlock({ offers: [] });
    const html = renderToStaticMarkup(leafletBlock);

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
