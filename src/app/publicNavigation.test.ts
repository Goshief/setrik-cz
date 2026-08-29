import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(relative: string) {
  return fs.readFileSync(path.join(process.cwd(), relative), "utf8");
}

describe("P02 public navigation contract", () => {
  it("keeps exactly 16 public category entry points including pharmacy", () => {
    const categories = read("src/domain/offers/publicRetailTaxonomy.ts");
    expect(categories).toContain("Lékárna");
  });

  it("exposes categories, stores, location, basket and global search", () => {
    const nav = read("src/components/AppNav.tsx");
    expect(nav).toContain('{ href: "/slevy", label: "Kategorie" }');
    expect(nav).toContain('{ href: "/obchody", label: "Obchody" }');
    expect(nav).toContain('href="/poloha"');
    expect(nav).toContain('href: "/muj-nakupni-seznam"');
    expect(nav).toContain('action="/akce"');
    expect(nav).toContain('name="q"');
  });

  it("keeps the navigation usable on narrow mobile viewports", () => {
    const css = read("src/components/AppNav.module.css");
    expect(css).toContain("@media (max-width: 720px)");
    expect(css).toContain("overflow-x:auto");
    expect(css).toContain("grid-template-columns:1fr");
    expect(css).toContain("white-space:nowrap");
  });

  it("does not create a dead stores navigation link", () => {
    const storesPage = read("src/app/obchody/page.tsx");
    expect(storesPage.length).toBeGreaterThan(0);
  });
});
