import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HomeHero } from "./HomeHero";
import { HomeCategoriesBlock } from "./HomeCenitoBlocks";

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children?: ReactNode; href: string }) =>
    createElement("a", { href, ...props }, children),
}));

describe("Šetřík redesign preview", () => {
  it("renders a compact hero with working navigation and approved local imagery", () => {
    const html = renderToStaticMarkup(createElement(HomeHero, {}));
    expect(html).toContain("Chytře plánujte nákupy");
    expect(html).toContain('href="/hledani"');
    expect(html).toContain('href="/muj-nakupni-seznam"');
    expect(html).toContain("/category-images/produce.webp");
    expect(html).toContain("/category-images/bakery.webp");
    expect(html).toContain("/setrik-brand.svg");
    expect(html).not.toContain("8 000 Kč");
  });

  it("shows functional photographic category links inside the homepage", () => {
    const html = renderToStaticMarkup(createElement(HomeCategoriesBlock, { embedded: true }));
    expect(html).toContain("Procházejte kategorie");
    expect(html).toContain("/category-images/produce.webp");
    expect(html).toContain("/category-images/dairy.webp");
    expect(html).toContain('href="/hledani?q=');
    expect(html).toContain("Mražené potraviny");
  });
});
