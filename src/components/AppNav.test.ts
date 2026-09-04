import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({ pathname: "/akce" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => createElement("a", { href, ...props }, children),
}));

vi.mock("@/components/AuthNav", () => ({
  AuthNav: () => null,
}));

vi.mock("@/components/AdminNavLink", () => ({
  AdminNavLink: () => null,
}));

import { AppNav, isAppNavItemActive, PUBLIC_NAV_ITEMS } from "./AppNav";

function primaryNavMarkup(html: string): string {
  return html.match(/<nav[^>]*aria-label="Hlavní navigace"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";
}

function primaryNavHrefs(html: string): string[] {
  return [...primaryNavMarkup(html).matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
}

describe("AppNav active state", () => {
  it("označí Akce vizuálně i sémanticky pouze na /akce", () => {
    navigation.pathname = "/akce";
    const html = renderToStaticMarkup(
      createElement(AppNav, { dbConfigured: false }),
    );

    expect(html).toMatch(
      /<a href="\/akce" aria-current="page" class="[^"]*itemActive[^"]*">Akce<\/a>/,
    );
    expect(html).toMatch(/<a href="\/" class="[^"]*item[^"]*">Domů<\/a>/);
    expect(html).not.toMatch(/href="\/" aria-current="page"/);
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
    const html = renderToStaticMarkup(
      createElement(AppNav, { dbConfigured: false }),
    );

    expect(html).toContain('href="/plan-nakupu"');
    expect(html).toContain(">Plán nákupu</a>");
    expect(html).toMatch(
      /href="\/plan-nakupu" aria-current="page" class="[^"]*itemActive/,
    );
    expect(html).not.toContain('href="/moznosti-reseni"');
  });

  it("hlavní navigace obsahuje Letáky a už ne Kategorie ani Obchody", () => {
    expect(PUBLIC_NAV_ITEMS).toEqual([
      { href: "/", label: "Domů" },
      { href: "/akce", label: "Akce" },
      { href: "/letaky", label: "Letáky" },
      { href: "/muj-nakupni-seznam", label: "Nákupní seznam" },
      { href: "/plan-nakupu", label: "Plán nákupu" },
      { href: "/zrnka", label: "Zrnka" },
    ]);

    navigation.pathname = "/letaky";
    const html = renderToStaticMarkup(
      createElement(AppNav, { dbConfigured: false }),
    );
    const nav = primaryNavMarkup(html);

    expect(primaryNavHrefs(html)).toEqual([
      "/",
      "/akce",
      "/letaky",
      "/muj-nakupni-seznam",
      "/plan-nakupu",
      "/zrnka",
    ]);
    expect(nav).toContain(">Letáky</a>");
    expect(nav).toMatch(
      /href="\/letaky" aria-current="page" class="[^"]*itemActive/,
    );
    expect(nav).not.toContain(">Kategorie</a>");
    expect(nav).not.toContain(">Obchody</a>");
    expect(nav).not.toContain('href="/slevy"');
    expect(nav).not.toContain('href="/obchody"');
  });

  it("nevrátí staré Kategorie/Obchody ani ze zveřejněné CMS konfigurace", () => {
    const html = renderToStaticMarkup(
      createElement(AppNav, {
        dbConfigured: true,
        navItems: [
          { href: "/", label: "Domů" },
          { href: "/akce", label: "Akce" },
          { href: "/slevy", label: "Kategorie" },
          { href: "/obchody", label: "Obchody" },
        ],
      }),
    );
    expect(primaryNavHrefs(html)).toEqual([
      "/",
      "/akce",
      "/letaky",
      "/muj-nakupni-seznam",
      "/plan-nakupu",
      "/zrnka",
    ]);
  });
});
