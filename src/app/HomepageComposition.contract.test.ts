import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HomeCategoriesBlock } from "./HomeCenitoBlocks";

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

function source(file: string): string {
  return readFileSync(new URL(file, import.meta.url), "utf8");
}

describe("homepage composition contract", () => {
  it("keeps the pre-category homepage sections in their original order", () => {
    const home = source("./HomeFeedView.tsx");
    const render = home.slice(home.indexOf("  return ("));
    const orderedMarkers = [
      "<HomeEsterkaPremiumStrip",
      "<HomeCartStrip",
      "<HomeRecommendedProductsBlock",
      'aria-labelledby="home-results-heading"',
      "className={styles.resultCount}",
      "<HomeOfferCarousel",
      "<HomePremiumFeedCta",
      "<HomeTrustStrip",
      "<HomeShoppingListPanel",
      "<HomeHowItWorks",
      "<HomeLeafletsBlock",
      "<footer",
    ];

    let previous = -1;
    for (const marker of orderedMarkers) {
      const index = render.indexOf(marker);
      expect(index, `${marker} must remain on the homepage`).toBeGreaterThan(
        previous,
      );
      previous = index;
    }
  });

  it("places the unchanged image category rail immediately after the cart CTA", () => {
    const cart = source("./HomeCartStrip.tsx");
    const cta = cart.indexOf('href="/muj-nakupni-seznam"');
    const categories = cart.indexOf("<HomeCategoriesBlock embedded />");
    const closingSection = cart.indexOf("</section>", categories);

    expect(cta).toBeGreaterThan(-1);
    expect(categories).toBeGreaterThan(cta);
    expect(closingSection).toBeGreaterThan(categories);

    const html = renderToStaticMarkup(
      createElement(HomeCategoriesBlock, { embedded: true }),
    );
    expect(html).toContain("Procházejte kategorie");
    expect(html).toContain("/category-thumbnails.svg#produce");
    expect(html.match(/class="[^"]*categoryCard[^"]*"/g)).toHaveLength(13);
  });

  it("keeps real offer loader output wired to count, cards, cart and list", () => {
    const home = source("./HomeFeedView.tsx");

    expect(home).toContain(
      "loadHomeOffersFeed(search, feedSort, page)",
    );
    expect(home).toContain("const offers = loadedOffers");
    expect(home).toContain(
      "<HomeCartStrip offerSavingsById={offerSavingsById} />",
    );
    expect(home).toContain("<strong>{offers.length}</strong>");
    expect(home).toContain(
      "<HomeRecommendedProductsBlock offers={offers}",
    );
    expect(home).toContain("<HomeOfferCarousel offers={offers}");
    expect(home).toContain("<HomeShoppingListPanel offers={offers} />");
    expect(home).toContain("<HomeLeafletsBlock offers={offers} />");
  });
});
