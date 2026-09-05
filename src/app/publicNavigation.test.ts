import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PUBLIC_RETAIL_CATEGORIES } from "@/domain/offers/publicRetailTaxonomy";

const root = process.cwd();
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("P02 public navigation contract", () => {
  it("keeps exactly 16 public category entry points including pharmacy", () => {
    expect(PUBLIC_RETAIL_CATEGORIES).toHaveLength(16);
    const ids = new Set<string>(PUBLIC_RETAIL_CATEGORIES.map((item) => item.id));
    expect(ids.has("lekarna")).toBe(true);
    expect(ids.has("alkohol")).toBe(false);
  });

  it("exposes Letaky in primary nav while keeping integrated plan, categories and stores outside primary nav", () => {
    const nav = read("src/components/AppNav.tsx");
    expect(nav).toContain('{ href: "/", label: "Domů" }');
    expect(nav).toContain('{ href: "/akce", label: "Akce" }');
    expect(nav).toContain('{ href: "/letaky", label: "Letáky" }');
    expect(nav).toContain('{ href: "/muj-nakupni-seznam", label: "Nákupní seznam" }');
    expect(nav).toContain('{ href: "/zrnka", label: "Zrnka" }');
    expect(nav).not.toContain('{ href: "/plan-nakupu", label: "Plán nákupu" }');
    expect(nav).toContain('href !== "/plan-nakupu"');
    expect(nav).not.toContain('{ href: "/slevy", label: "Kategorie" }');
    expect(nav).not.toContain('{ href: "/obchody", label: "Obchody" }');
    expect(nav).toContain('href="/poloha"');
    expect(nav).toContain('action="/akce"');
    expect(nav).toContain('name="q"');
  });

  it("keeps the navigation usable on narrow mobile viewports", () => {
    const css = read("src/components/AppNav.module.css");
    expect(css).toContain("@media (max-width: 520px)");
    expect(css).toContain("overflow-x: auto");
    expect(css).toContain("flex-basis: 100%");
    expect(css).toContain("white-space: nowrap");
  });

  it("keeps store routes functional even though stores are not a primary nav item", () => {
    const storesPage = read("src/app/obchody/page.tsx");
    expect(storesPage).toContain('endpoint.searchParams.set("select", "store_id")');
    expect(storesPage).toContain('endpoint.searchParams.set("is_active_today", "eq.true")');
    expect(storesPage).toContain("isInternalTestStoreId(value)");
    expect(storesPage).toContain("/obchody/${encodeURIComponent(store.value)}");
    expect(storesPage).toContain("/akce?store=");
    expect(storesPage).toContain("publikovatelnou aktivní nabídku");
  });
});
