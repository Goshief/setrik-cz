import { createElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HomeLeafletsBlock } from "./HomeCenitoBlocks";
import { LetakyCatalogGrid } from "./letaky/LetakyPageStates";
import { LeafletDetailView } from "./letaky/[id]/LeafletDetailView";
import { ProductDetailView } from "./produkt/[slug]/ProductDetailView";
import type { OfferDetailContextCard } from "@/lib/offerDetailContext";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";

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

const leaflet = {
  id: "11111111-1111-4111-8111-111111111111",
  retailerId: "lidl",
  retailerName: "Lidl",
  title: "Lidl: akční leták",
  validFrom: "2026-09-01",
  validTo: "2026-09-07",
  validLabel: "01.09.2026–07.09.2026",
  href: "/letaky/11111111-1111-4111-8111-111111111111",
  coverHref: null,
  sourceUrl: "https://www.lidl.cz/letak.pdf",
  pageCount: 8,
  mimeKind: "pdf" as const,
  hasStoredDocument: true,
};

describe("leaflet vs offer vs store navigation", () => {
  it("homepage leaflet cards go to /letaky/[id], catalog more-link to /letaky", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, { leaflets: [leaflet], state: "live" }),
    );
    expect(html).toContain("Akční letáky");
    expect(html).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(html).toContain("Všechny akce");
    expect(html).toContain('href="/letaky"');
    expect(html).toContain(`href="${leaflet.href}"`);
    expect(html).toContain("Lidl");
    expect(html).toContain("Lidl: akční leták");
    expect(html).toContain("01.09.2026–07.09.2026");
    expect(html).toContain("leafletFallback");
    expect(html).not.toContain("Všechny letáky");
    expect(html).not.toContain("/nabidky/");
    expect(html).not.toContain("/obchody/");
    expect(html).not.toContain('href="/akce"');
    expect(html).not.toMatch(/\d+(?:[.,]\d+)?\s*Kč/);
  });

  it("homepage leaflet rail shows coverHref when present and never /obchody/", () => {
    const withCover = {
      ...leaflet,
      id: "22222222-2222-4222-8222-222222222222",
      href: "/letaky/22222222-2222-4222-8222-222222222222",
      coverHref: "/api/letaky/22222222-2222-4222-8222-222222222222/cover",
      mimeKind: "image" as const,
    };
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, { leaflets: [withCover], state: "live" }),
    );
    expect(html).toContain("Všechny akce");
    expect(html).toContain('href="/letaky"');
    expect(html).toContain('href="/letaky/22222222-2222-4222-8222-222222222222"');
    expect(html).toContain('src="/api/letaky/22222222-2222-4222-8222-222222222222/cover"');
    expect(html).not.toContain("/obchody/");
    expect(html).not.toContain("/nabidky/");
    expect(html).not.toMatch(/\d+(?:[.,]\d+)?\s*Kč/);
  });

  it("/letaky catalog cards go to leaflet detail, not product offers", () => {
    const html = renderToStaticMarkup(
      createElement(LetakyCatalogGrid, { leaflets: [leaflet] }),
    );
    expect(html).toContain(`href="${leaflet.href}"`);
    expect(html).toContain('data-testid="letaky-catalog-card"');
    expect(html).not.toContain('href="/nabidky/');
    expect(html).not.toContain('href="/akce?');
  });

  it("/letaky catalog card uses the cover route when coverHref is set", () => {
    const withCover = {
      ...leaflet,
      coverHref: "/api/letaky/11111111-1111-4111-8111-111111111111/cover",
    };
    const html = renderToStaticMarkup(
      createElement(LetakyCatalogGrid, { leaflets: [withCover] }),
    );
    expect(html).toContain(
      'src="/api/letaky/11111111-1111-4111-8111-111111111111/cover"',
    );
    expect(html).toContain(`href="${leaflet.href}"`);
    expect(html).not.toContain("/obchody/");
    expect(html).not.toContain('href="/nabidky/');
  });

  it("leaflet detail keeps the original source as a secondary link and store page intact", () => {
    const html = renderToStaticMarkup(
      createElement(LeafletDetailView, {
        leaflet,
        offers: [
          {
            id: "42",
            name: "Máslo 250 g",
            href: "/nabidky/maslo-250-g-lidl-42",
            storeName: "Lidl",
          },
        ],
      }),
    );
    expect(html).toContain('data-testid="leaflet-detail-page"');
    expect(html).toContain('href="/letaky"');
    expect(html).toContain('href="/obchody/lidl"');
    expect(html).toContain('href="https://www.lidl.cz/letak.pdf"');
    expect(html).toContain("Otevřít originál");
    expect(html).toContain("Akce z tohoto letáku");
    expect(html).toContain("/nabidky/maslo-250-g-lidl-42");
    expect(html).toContain("/api/letaky/11111111-1111-4111-8111-111111111111/file");
  });

  it("store directory still links obchod → obchod and product pages still use /nabidky", () => {
    const stores = readFileSync(new URL("./obchody/page.tsx", import.meta.url), "utf8");
    const retailer = readFileSync(
      new URL("./obchody/[retailer]/page.tsx", import.meta.url),
      "utf8",
    );
    expect(stores).toContain("/obchody/${encodeURIComponent(store.value)}");
    expect(stores).toContain("/akce?store=${encodeURIComponent(store.value)}");
    expect(retailer).toContain("/obchody/${encodeURIComponent(retailer)}/${encodeURIComponent(String(branch.id))}");
    expect(retailer).toContain("/akce?store=${encodeURIComponent(retailer)}");

    const vm = {
      identity: { name: "Máslo", packaging: "250 g", brand: "Madeta", category: "Mléčné" },
    } as OfferDetailViewModel;
    const card: OfferDetailContextCard = {
      offerId: "1",
      canonicalPath: "/nabidky/maslo-1",
      storeId: "albert",
      storeName: "Albert",
      name: "Máslo",
      packaging: "250 g",
      imageUrl: null,
      imageConfidence: "missing",
      imageSource: "none",
      mainPriceKc: 39.9,
      referencePriceKc: 59.9,
      savingsKc: 10,
      savingsPercent: 17,
      unitPriceKc: 159.6,
      unitLabel: "Kč / kg",
      loyaltyPriceKc: null,
      promoLabel: "Letáková akce",
      validFrom: "2026-08-20",
      validTo: "2026-08-31",
    };
    const productHtml = renderToStaticMarkup(
      createElement(ProductDetailView, {
        viewModel: vm,
        offers: [card],
        alternatives: [],
        branches: [],
        priceInsight: {
          recommendation: "collecting",
          label: "Historie se teprve sbírá",
          explanation: "Pro doporučení potřebujeme více dat.",
          confidence: "none",
          currentPrice: 39.9,
          minimumPrice: null,
          medianPrice: null,
          maximumPrice: null,
          snapshotCount: 1,
          observationDays: 1,
          historySpanDays: 0,
          stockUpEligible: false,
          stockUpNote: "Do zásoby nenavrhujeme bez doložené trvanlivosti produktu.",
        },
        concreteOfferPath: "/nabidky/maslo-albert-1",
      }),
    );
    expect(productHtml).toContain("/nabidky/maslo-1");
    expect(productHtml).toContain("/nabidky/maslo-albert-1");
    expect(productHtml).not.toContain("/letaky/");
  });
});
