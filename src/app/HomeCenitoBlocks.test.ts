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

  it("zobrazí v Akčních letácích odkazy na prodejny, když živé nabídky nejsou dostupné", () => {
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
