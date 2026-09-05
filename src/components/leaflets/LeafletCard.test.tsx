import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { LeafletCard } from "./LeafletCard";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { href, ...props }, children),
}));

const leaflet: ActiveLeaflet = {
  id: "11111111-1111-4111-8111-111111111111",
  retailerId: "billa",
  retailerName: "Billa",
  title: "Velký leták",
  validFrom: "2026-09-02",
  validTo: "2026-09-08",
  validLabel: "2. 9. 2026–8. 9. 2026",
  pageCount: 40,
  coverHref: "/api/letaky/11111111-1111-4111-8111-111111111111/cover",
  href: "/letaky/11111111-1111-4111-8111-111111111111",
  sourceUrl: "https://www.billa.cz/akcni-letaky",
  mimeKind: "pdf",
  hasStoredDocument: true,
};

describe("LeafletCard", () => {
  it("drží společný cover, retailer, title, platnost a detail route", () => {
    const html = renderToStaticMarkup(createElement(LeafletCard, { leaflet, variant: "home" }));

    expect(html).toContain(`href="${leaflet.href}"`);
    expect(html).toContain(leaflet.coverHref!);
    expect(html).toContain("Billa");
    expect(html).toContain("Velký leták");
    expect(html).toContain("Platí 2. 9. 2026–8. 9. 2026");
    expect(html).toContain('data-leaflet-card="true"');
    expect(html).toContain(`data-leaflet-id="${leaflet.id}"`);
    expect(html).toContain('data-leaflet-new="false"');
    expect(html).not.toContain("Nový");
    expect(html).not.toContain("/nabidky/");
    expect(html).not.toContain("/obchody/");
  });

  it("ukáže badge Nový pouze pro dokument explicitně označený podle importního stáří", () => {
    const fresh = renderToStaticMarkup(
      createElement(LeafletCard, {
        leaflet: { ...leaflet, isNew: true } as ActiveLeaflet,
        variant: "catalog",
      }),
    );
    const old = renderToStaticMarkup(
      createElement(LeafletCard, {
        leaflet: { ...leaflet, isNew: false } as ActiveLeaflet,
        variant: "catalog",
      }),
    );

    expect(fresh).toContain('data-leaflet-new="true"');
    expect(fresh).toContain("Nový");
    expect(old).toContain('data-leaflet-new="false"');
    expect(old).not.toContain("Nový");
  });

  it("zobrazí countdown platnosti z veřejného DTO na homepage i v katalogu", () => {
    const endingToday = { ...leaflet, expiryLabel: "Končí dnes" } as ActiveLeaflet;
    const endingSoon = { ...leaflet, expiryLabel: "Končí za 3 dny" } as ActiveLeaflet;

    const home = renderToStaticMarkup(
      createElement(LeafletCard, { leaflet: endingToday, variant: "home" }),
    );
    const catalog = renderToStaticMarkup(
      createElement(LeafletCard, { leaflet: endingSoon, variant: "catalog" }),
    );

    expect(home).toContain("Končí dnes");
    expect(home).toContain('data-leaflet-expiry="Končí dnes"');
    expect(catalog).toContain("Končí za 3 dny");
    expect(catalog).toContain('data-leaflet-expiry="Končí za 3 dny"');
  });

  it("bez expiryLabel nevyrábí falešný countdown", () => {
    const html = renderToStaticMarkup(createElement(LeafletCard, { leaflet }));
    expect(html).not.toContain("Končí dnes");
    expect(html).not.toContain("Končí zítra");
    expect(html).not.toContain("data-leaflet-expiry");
  });

  it("catalog varianta může navíc ukázat počet stran bez změny core card contractu", () => {
    const catalog = renderToStaticMarkup(
      createElement(LeafletCard, { leaflet, variant: "catalog", showPageCount: true }),
    );
    const home = renderToStaticMarkup(
      createElement(LeafletCard, { leaflet, variant: "home", showPageCount: false }),
    );

    expect(catalog).toContain("40 stran");
    expect(home).not.toContain("40 stran");
    expect(catalog).toContain(`href="${leaflet.href}"`);
    expect(home).toContain(`href="${leaflet.href}"`);
  });

  it("při chybějícím coveru použije retailer fallback, ne produktový placeholder", () => {
    const html = renderToStaticMarkup(
      createElement(LeafletCard, { leaflet: { ...leaflet, coverHref: null } }),
    );

    expect(html).toContain("Billa");
    expect(html).not.toContain("AKCE");
    expect(html).not.toContain("Kč");
  });
});
