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
  it("nevyrábí falešné doporučené produkty bez databázových nabídek", () => {
    const html = renderToStaticMarkup(
      createElement(HomeRecommendedProductsBlock, {
        offers: [],
        productCardsByOfferId: {},
      }),
    );

    expect(html).toContain("Doporučené produkty");
    expect(html).not.toContain('href="/hledani?q=');
    expect(html).not.toContain("product-types/");
    expect(html).not.toContain('href="/nabidky/');
  });

  it("nevyrábí falešné letáky bez databázových nabídek", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, { offers: [] }),
    );

    expect(html).toContain("Akční letáky");
    expect(html).not.toMatch(/href="\/obchody\/(?:lidl|kaufland|billa|albert)"/);
    expect(html).toContain('href="/akce"');
    expect(html).not.toContain('href="/nabidky/');
  });
});
