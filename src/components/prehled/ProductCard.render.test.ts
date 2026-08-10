import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ProductCard } from "./ProductCard";
import type { ProductCardData } from "./types";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children?: ReactNode;
    [key: string]: unknown;
  }) => createElement("a", { href, ...rest }, children),
}));

function baseCard(overrides: Partial<ProductCardData> = {}): ProductCardData {
  return {
    id: "offer-1",
    name: "Test Produkt",
    store: "Lidl",
    imageUrl: null,
    currentPrice: 99,
    originalPrice: 109,
    hasSale: true,
    status: "buy",
    oftenDiscounted: false,
    saleSoon: false,
    prehledSection: "buy-now",
    ...overrides,
  };
}

describe("ProductCard image rendering", () => {
  it("renders image element when imageUrl is present", () => {
    const html = renderToStaticMarkup(
      createElement(ProductCard, baseCard({ imageUrl: "https://cdn.example/product.jpg" }))
    );
    expect(html).toContain('src="https://cdn.example/product.jpg"');
    expect(html).not.toContain("Bez obrázku");
  });

  it("renders placeholder text when imageUrl is missing", () => {
    const html = renderToStaticMarkup(
      createElement(ProductCard, baseCard({ imageUrl: null }))
    );
    expect(html).toContain("Bez obrázku");
    expect(html).not.toContain("<img");
  });

  it("renders a trusted generic fallback as a visibly labelled illustration", () => {
    const html = renderToStaticMarkup(
      createElement(
        ProductCard,
        baseCard({
          imageUrl: null,
          imageFallbackUrl: "https://storage.example.test/maslo.png",
        }),
      ),
    );
    expect(html).toContain("Ilustrační foto");
    expect(html).toContain(
      'alt="Ilustrační obrázek produktu: Test Produkt"',
    );
  });
});

describe("ProductCard resolved price rendering", () => {
  it("renders effective and reference prices without changing the card markup", () => {
    const html = renderToStaticMarkup(
      createElement(
        ProductCard,
        baseCard({ currentPrice: 80, originalPrice: 120, hasSale: true }),
      ),
    );

    expect(html).toContain("80 Kč");
    expect(html).toContain("120 Kč");
    expect(html).toContain(">Akce<");
  });

  it("renders the loyalty badge when the resolved price requires a card", () => {
    const html = renderToStaticMarkup(
      createElement(
        ProductCard,
        baseCard({
          currentPrice: 80,
          originalPrice: 120,
          hasSale: true,
          hasLoyaltyCard: true,
          loyaltyPrice: 80,
        }),
      ),
    );

    expect(html).toContain("S věrnostní kartou");
    expect(html).not.toContain(">Akce<");
  });
});
