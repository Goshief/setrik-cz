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
  it("zobrazí doporučené produkty jako bezpečný navigační fallback bez falešné ceny", () => {
    const html = renderToStaticMarkup(
      createElement(HomeRecommendedProductsBlock, {
        offers: [],
        productCardsByOfferId: {},
      }),
    );

    expect(html).toContain("Doporučené produkty");
    expect(html).toContain('data-home-recommended-state="fallback"');
    expect(html).toContain('href="/hledani?q=');
    expect(html).toContain("Máslo");
    expect(html).toContain("Sýr");
    expect(html).toContain("product-types/butter.png");
    expect(html).not.toContain('href="/nabidky/');
    expect(html).not.toMatch(/\d+[,.]\d*\s*Kč/);
  });

  it("zobrazí produktový fallback také v Akčních letácích bez falešného obchodu a ceny", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, { offers: [] }),
    );

    expect(html).toContain("Akční letáky");
    expect(html).toContain('data-home-leaflets-state="fallback"');
    expect(html).toContain('href="/akce"');
    expect(html).toContain('href="/hledani?q=');
    expect(html).toContain("Najít aktuální nabídky");
    expect(html).not.toMatch(/href="\/obchody\/(?:lidl|kaufland|billa|albert)"/);
    expect(html).not.toContain('href="/nabidky/');
    expect(html).not.toMatch(/\d+[,.]\d*\s*Kč/);
  });
});
