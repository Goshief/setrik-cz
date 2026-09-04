import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_MAIN_NAV_ITEMS } from "@/lib/cmsNavigation";
import { CONTENT_DEFINITIONS } from "@/lib/contentRegistry";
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

  it("exposes leaflets, location, basket and global search in primary nav", () => {
    const nav = read("src/components/AppNav.tsx");
    expect(nav).toContain('{ href: "/", label: "Domů" }');
    expect(nav).toContain('{ href: "/akce", label: "Akce" }');
    expect(nav).toContain('{ href: "/letaky", label: "Letáky" }');
    expect(nav).toContain('{ href: "/muj-nakupni-seznam", label: "Nákupní seznam" }');
    expect(nav).toContain('{ href: "/plan-nakupu", label: "Plán nákupu" }');
    expect(nav).toContain('{ href: "/zrnka", label: "Zrnka" }');
    expect(nav).not.toContain('{ href: "/slevy", label: "Kategorie" }');
    expect(nav).not.toContain('{ href: "/obchody", label: "Obchody" }');
    expect(nav).not.toContain("PRODUCT_NAV_ITEMS");
    expect(nav).toContain('href="/poloha"');
    expect(nav).toContain('action="/akce"');
    expect(nav).toContain('name="q"');
    expect(nav.indexOf('{ href: "/akce", label: "Akce" }')).toBeLessThan(
      nav.indexOf('{ href: "/letaky", label: "Letáky" }'),
    );
    expect(nav.indexOf('{ href: "/letaky", label: "Letáky" }')).toBeLessThan(
      nav.indexOf('{ href: "/muj-nakupni-seznam", label: "Nákupní seznam" }'),
    );
  });

  it("keeps category and store directory pages after removing them from primary nav", () => {
    const slevy = read("src/app/slevy/page.tsx");
    const stores = read("src/app/obchody/page.tsx");
    const retailer = read("src/app/obchody/[retailer]/page.tsx");
    expect(slevy).toContain('canonical: "/slevy"');
    expect(slevy).toContain("export default function SlevyPage");
    expect(stores).toContain('canonical: "/obchody"');
    expect(stores).toContain("export default async function ObchodyPage");
    expect(retailer).toContain("export default async function RetailerPage");
  });

  it("CMS default/fallback primary nav matches the public bar, including Letáky", () => {
    expect(DEFAULT_MAIN_NAV_ITEMS.map((item) => ({ href: item.href, label: item.label }))).toEqual([
      { href: "/", label: "Domů" },
      { href: "/akce", label: "Akce" },
      { href: "/letaky", label: "Letáky" },
      { href: "/muj-nakupni-seznam", label: "Nákupní seznam" },
      { href: "/plan-nakupu", label: "Plán nákupu" },
      { href: "/zrnka", label: "Zrnka" },
    ]);
    expect(DEFAULT_MAIN_NAV_ITEMS.some((item) => item.href === "/letaky" && item.label === "Letáky")).toBe(
      true,
    );
    expect(DEFAULT_MAIN_NAV_ITEMS.some((item) => item.href === "/slevy" || item.label === "Kategorie")).toBe(
      false,
    );
    expect(DEFAULT_MAIN_NAV_ITEMS.some((item) => item.href === "/obchody" || item.label === "Obchody")).toBe(
      false,
    );

    const registryDefault = CONTENT_DEFINITIONS.find((item) => item.key === "chrome.nav.items");
    expect(registryDefault).toBeDefined();
    expect(JSON.parse(registryDefault!.defaultValue)).toEqual(DEFAULT_MAIN_NAV_ITEMS);
  });

  it("keeps the navigation usable on narrow mobile viewports", () => {
    const css = read("src/components/AppNav.module.css");
    expect(css).toContain("@media (max-width: 520px)");
    expect(css).toContain("overflow-x: auto");
    expect(css).toContain("flex-basis: 100%");
    expect(css).toContain("white-space: nowrap");
  });

  it("does not create a dead stores navigation link", () => {
    const storesPage = read("src/app/obchody/page.tsx");
    expect(storesPage).toContain('endpoint.searchParams.set("select", "store_id")');
    expect(storesPage).toContain('endpoint.searchParams.set("is_active_today", "eq.true")');
    expect(storesPage).toContain("isInternalTestStoreId(value)");
    expect(storesPage).toContain("/obchody/${encodeURIComponent(store.value)}");
    expect(storesPage).toContain("/akce?store=");
    expect(storesPage).toContain("publikovatelnou aktivní nabídku");
  });
});
