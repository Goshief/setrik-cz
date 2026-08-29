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

describe("HomeCenitoBlocks fallbacks", () => {
  it("vykreslí šest doporučených kategorií i bez databázových nabídek", () => {
    const html = renderToStaticMarkup(
      createElement(HomeRecommendedProductsBlock, {
        offers: [],
        productCardsByOfferId: {},
      }),
    );

    expect(html).toContain("Doporučené produkty");
    expect(html.match(/href="\/hledani\?q=/g)).toHaveLength(6);
    expect(html.match(/product-types\//g)).toHaveLength(6);
    expect(html).not.toContain('href="/nabidky/');
  });

  it("vykreslí čtyři odkazy na obchody v letácích i při výpadku feedu", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, { offers: [] }),
    );

    expect(html).toContain("Akční letáky");
    expect(
      html.match(/href="\/obchody\/(?:lidl|kaufland|billa|albert)"/g),
    ).toHaveLength(4);
    expect(html).toContain('href="/akce"');
    expect(html).not.toContain('href="/nabidky/');
  });
});
