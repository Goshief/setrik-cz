import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({ pathname: "/akce" }));

vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) =>
    createElement("a", { href, ...props }, children),
}));
vi.mock("@/components/AuthNav", () => ({ AuthNav: () => null }));
vi.mock("@/components/AdminNavLink", () => ({ AdminNavLink: () => null }));

import { AppNav, isAppNavItemActive } from "./AppNav";

describe("AppNav active state", () => {
  it("označí Akce dnes jako aktivní a vykreslí cílový shell", () => {
    navigation.pathname = "/akce";
    const html = renderToStaticMarkup(createElement(AppNav, { dbConfigured: false }));

    expect(html).toContain("Šetřík");
    expect(html).toContain(".cz");
    expect(html).toContain("Hledejte produkt, kategorii nebo obchod...");
    expect(html).toContain("Akce dnes");
    expect(html).toContain("Obchody");
    expect(html).toContain("Kategorie");
    expect(html).toContain("Moje produkty");
    expect(html).toContain("Upozornění");
    expect(html).toMatch(/href="\/akce" aria-current="page" class="[^"]*itemActive/);
  });

  it("nepovažuje podobný prefix za podstránku Akcí", () => {
    expect(isAppNavItemActive("/akce", "/akce")).toBe(true);
    expect(isAppNavItemActive("/akce/archiv", "/akce")).toBe(true);
    expect(isAppNavItemActive("/akce-extra", "/akce")).toBe(false);
    expect(isAppNavItemActive("/", "/")).toBe(true);
    expect(isAppNavItemActive("/akce", "/")).toBe(false);
  });

  it("zobrazuje kanonický Plán nákupu a označí ho jako aktivní", () => {
    navigation.pathname = "/plan-nakupu";
    const html = renderToStaticMarkup(createElement(AppNav, { dbConfigured: false }));

    expect(html).toContain('href="/plan-nakupu"');
    expect(html).toContain("Plán nákupu");
    expect(html).toMatch(/href="\/plan-nakupu" aria-current="page" class="[^"]*itemActive/);
    expect(html).not.toContain('href="/moznosti-reseni"');
  });
});
