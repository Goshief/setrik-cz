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

import { AppNav, isAppNavItemActive } from "./AppNav";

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
});
