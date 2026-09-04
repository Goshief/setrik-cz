import { createElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import {
  ACTIVE_LEAFLETS_API_PATH,
  LEAFLET_CATALOG_PATH,
  leafletCoverApiPath,
  leafletFileApiPath,
} from "@/lib/activeLeaflet";
import { HomeLeafletsBlock } from "./HomeCenitoBlocks";
import { LeafletViewer } from "./letaky/[id]/LeafletViewer";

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

const LIVE_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const PDF_ID = "11111111-1111-4111-8111-111111111111";
const FAKE_STORE_HREFS = [
  'href="/obchody"',
  'href="/obchody/',
  'href="/nabidky"',
  'href="/nabidky/',
] as const;

function source(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

function extractFunction(fileSource: string, exportName: string, nextExportName?: string): string {
  const start = fileSource.indexOf(`export function ${exportName}`);
  expect(start, `${exportName} must exist`).toBeGreaterThanOrEqual(0);
  if (!nextExportName) return fileSource.slice(start);
  const end = fileSource.indexOf(`export function ${nextExportName}`, start + 1);
  expect(end, `${nextExportName} must follow ${exportName}`).toBeGreaterThan(start);
  return fileSource.slice(start, end);
}

function leafletsSection(html: string): string {
  const match = html.match(
    /<section[^>]*(?:data-testid="home-leaflets-section"|aria-labelledby="home-leaflets-heading")[^>]*>[\s\S]*?<\/section>/,
  );
  return match?.[0] ?? html;
}

function liveLeaflet(overrides: Partial<ActiveLeaflet> = {}): ActiveLeaflet {
  return {
    id: LIVE_ID,
    retailerId: "penny",
    retailerName: "Penny",
    title: "Penny: akční leták",
    validFrom: "2026-09-01",
    validTo: "2026-09-07",
    validLabel: "01.09.2026–07.09.2026",
    href: `/letaky/${LIVE_ID}`,
    coverHref: `/api/letaky/${LIVE_ID}/cover`,
    sourceUrl: "https://www.penny.cz/letak.webp",
    pageCount: 1,
    mimeKind: "image",
    hasStoredDocument: true,
    ...overrides,
  };
}

function assertNoOfferOrStoreEscape(html: string) {
  for (const href of FAKE_STORE_HREFS) {
    expect(html).not.toContain(href);
  }
  expect(html).not.toContain("/obchody/");
  expect(html).not.toContain("/nabidky/");
  expect(html).not.toContain('href="/akce"');
  expect(html).not.toMatch(/\d+(?:[.,]\d+)?\s*Kč/);
}

describe("leaflet source-read contracts", () => {
  it("1. homepage Akční letáky block never renders OfferRow and CTA is LEAFLET_CATALOG_PATH", () => {
    const blocks = source("./HomeCenitoBlocks.tsx");
    const leafletsBody = extractFunction(
      blocks,
      "HomeLeafletsBlock",
      "HomeRecommendedProductsBlock",
    );

    expect(leafletsBody).toContain("Akční letáky");
    expect(leafletsBody).toContain("Všechny akce");
    expect(leafletsBody).toContain("LEAFLET_CATALOG_PATH");
    expect(leafletsBody).toContain("href={LEAFLET_CATALOG_PATH}");
    expect(leafletsBody).toContain("selectRenderableHomeLeaflets");
    expect(leafletsBody).toContain("ActiveLeaflet");
    expect(leafletsBody).toContain("leafletFallback");
    expect(leafletsBody).not.toContain("OfferRow");
    expect(leafletsBody).not.toContain("offers.slice");
    expect(leafletsBody).not.toContain("view.offers");
    expect(leafletsBody).not.toContain("buildOfferSlug");
    expect(leafletsBody).not.toContain("/nabidky");
    expect(leafletsBody).not.toContain("/obchody");
    expect(leafletsBody).not.toContain("fallbackLeafletStores");
    expect(leafletsBody).not.toContain("Kč");

    const live = source("./HomeLeafletsBlockLive.tsx");
    expect(live).toContain("ACTIVE_LEAFLETS_API_PATH");
    expect(live).toContain("selectRenderableHomeLeaflets");
    expect(live).toContain("isActiveLeaflet");
    expect(live).toContain("type ActiveLeaflet");
    expect(live).toContain("<HomeLeafletsBlock leaflets={leaflets}");
    expect(live).not.toContain("OfferRow");
    expect(live).not.toContain("offers.slice");
    expect(live).not.toContain("useHomeOffersLive");
    expect(live).not.toContain("view.offers");
    expect(live).not.toContain("/nabidky");
    expect(live).not.toContain("/obchody");

    const feed = source("./HomeFeedView.tsx");
    expect(feed).toContain("<HomeLeafletsBlockLive");
    expect(feed).not.toContain("<HomeLeafletsBlock offers=");
    expect(feed).not.toContain("HomeLeafletsBlock offers={view.offers}");
    expect(feed).not.toContain("HomeLeafletsBlock offers={offers");
  });

  it("5. /letaky uses the same ActiveLeaflet / /api/letaky DTO contract as homepage", () => {
    const catalog = source("./letaky/LetakyCatalogLive.tsx");
    const api = source("./api/letaky/route.ts");
    const live = source("./HomeLeafletsBlockLive.tsx");

    for (const src of [catalog, live, api]) {
      expect(src).toContain("ActiveLeaflet");
      expect(src).toContain("selectRenderableHomeLeaflets");
      expect(src).not.toContain("OfferRow");
      expect(src).not.toContain("offers.slice");
      expect(src).not.toContain("buildOfferSlug");
    }

    expect(catalog).toContain("ACTIVE_LEAFLETS_API_PATH");
    expect(catalog).toContain("isActiveLeaflet");
    expect(catalog).toContain("fetch(");
    expect(catalog).not.toContain("/nabidky");
    expect(catalog).not.toContain("/obchody");

    expect(live).toContain("ACTIVE_LEAFLETS_API_PATH");
    expect(api).toContain("ActiveLeafletsApiResponse");
    expect(api).toContain("leaflets: ActiveLeaflet[]");
    expect(api).toContain("loadActiveLeaflets");
    expect(api).toContain("toPublicLeafletPayload");
    expect(api).not.toContain("storage_path");
    expect(api).not.toContain("storageBucket");
    expect(api).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE");

    expect(LEAFLET_CATALOG_PATH).toBe("/letaky");
    expect(ACTIVE_LEAFLETS_API_PATH).toBe("/api/letaky");
  });

  it("6. /letaky/[id] viewer uses /api/letaky/[id]/file for the stored document", () => {
    const viewer = source("./letaky/[id]/LeafletViewer.tsx");
    const fileRoute = source("./api/letaky/[id]/file/route.ts");
    const detail = source("./letaky/[id]/page.tsx");

    expect(viewer).toContain("leafletFileApiPath");
    expect(viewer).toContain("data-testid=\"leaflet-viewer\"");
    expect(viewer).toContain("leafletFileApiPath(leaflet.id)");
    expect(viewer).not.toContain("OfferRow");
    expect(viewer).not.toContain("createSignedUrl");
    expect(viewer).not.toContain("getSupabaseAdmin");
    expect(viewer).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE");
    expect(viewer).not.toContain("SUPABASE_SERVICE_ROLE");

    expect(fileRoute).toContain("loadActiveLeafletById");
    expect(fileRoute).toContain("resolveLeafletFileUrl");
    expect(fileRoute).not.toContain("OfferRow");
    expect(fileRoute).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE");

    expect(detail).toContain("loadActiveLeafletById");
    expect(detail).toContain("LeafletDetailView");
  });

  it("AppNav contains Letáky → /letaky", () => {
    const nav = source("../components/AppNav.tsx");
    expect(nav).toContain('{ href: "/letaky", label: "Letáky" }');
    expect(nav).toContain('{ href: "/akce", label: "Akce" }');
    expect(nav).not.toContain('{ href: "/obchody", label: "Obchody" }');
    expect(nav).not.toContain('{ href: "/slevy", label: "Kategorie" }');
  });
});

describe("homepage HomeLeafletsBlock render invariants", () => {
  it("2–4. live leaflet card goes to /letaky/[id], never /nabidky or /obchody; CTA is Všechny akce → /letaky", () => {
    const html = leafletsSection(
      renderToStaticMarkup(
        createElement(HomeLeafletsBlock, {
          state: "live",
          leaflets: [liveLeaflet()],
        }),
      ),
    );

    expect(html).toContain("Akční letáky");
    expect(html).toContain("Všechny akce");
    expect(html).toContain(`href="${LEAFLET_CATALOG_PATH}"`);
    expect(html).toContain(`href="/letaky/${LIVE_ID}"`);
    expect(html).toContain(`src="${leafletCoverApiPath(LIVE_ID)}"`);
    expect(html).toContain('data-home-leaflets-state="live"');
    expect(html).not.toContain("Všechny letáky");
    assertNoOfferOrStoreEscape(html);
  });

  it("2–4 + 10. empty state has CTA /letaky, no offer/store cards, explicit empty marker", () => {
    const html = leafletsSection(
      renderToStaticMarkup(
        createElement(HomeLeafletsBlock, { leaflets: [], state: "empty" }),
      ),
    );

    expect(html).toContain("Akční letáky");
    expect(html).toContain("Všechny akce");
    expect(html).toContain(`href="${LEAFLET_CATALOG_PATH}"`);
    expect(html).toContain('data-home-leaflets-state="empty"');
    expect(html).not.toContain("leafletGrid");
    expect(html).not.toContain("leafletCard");
    expect(html).not.toContain("Lidl");
    expect(html).not.toContain("Kaufland");
    expect(html).not.toContain("Billa");
    expect(html).not.toContain("Albert");
    expect(html).not.toContain("Zobrazit akce");
    assertNoOfferOrStoreEscape(html);
  });

  it("2–4 + 10. unavailable state is an explicit error, never fake store cards", () => {
    const html = leafletsSection(
      renderToStaticMarkup(
        createElement(HomeLeafletsBlock, { leaflets: [], state: "unavailable" }),
      ),
    );

    expect(html).toContain("Akční letáky");
    expect(html).toContain("Všechny akce");
    expect(html).toContain(`href="${LEAFLET_CATALOG_PATH}"`);
    expect(html).toContain('data-home-leaflets-state="unavailable"');
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("leafletGrid");
    expect(html).not.toContain("Lidl");
    expect(html).not.toContain("Kaufland");
    assertNoOfferOrStoreEscape(html);
  });

  it("10. PDF without coverHref uses leafletFallback, never a fake /obchody store card", () => {
    const html = leafletsSection(
      renderToStaticMarkup(
        createElement(HomeLeafletsBlock, {
          state: "live",
          leaflets: [
            liveLeaflet({
              id: PDF_ID,
              retailerId: "lidl",
              retailerName: "Lidl",
              title: "Lidl: akční leták",
              href: `/letaky/${PDF_ID}`,
              coverHref: null,
              mimeKind: "pdf",
              hasStoredDocument: true,
              sourceUrl: "https://www.lidl.cz/letak.pdf",
              pageCount: 8,
            }),
          ],
        }),
      ),
    );

    expect(html).toContain("leafletFallback");
    expect(html).toContain("Lidl");
    expect(html).toContain(`href="/letaky/${PDF_ID}"`);
    expect(html).toContain("Všechny akce");
    expect(html).toContain(`href="${LEAFLET_CATALOG_PATH}"`);
    expect(html).not.toContain("<img");
    assertNoOfferOrStoreEscape(html);
  });
});

describe("LeafletViewer document invariant", () => {
  it("6. stored PDF/image render through /api/letaky/[id]/file", () => {
    const pdf: ActiveLeaflet = liveLeaflet({
      id: PDF_ID,
      href: `/letaky/${PDF_ID}`,
      coverHref: null,
      mimeKind: "pdf",
      pageCount: 8,
      hasStoredDocument: true,
      title: "Lidl: akční leták",
      retailerName: "Lidl",
    });
    const pdfHtml = renderToStaticMarkup(createElement(LeafletViewer, { leaflet: pdf }));
    expect(pdfHtml).toContain('data-testid="leaflet-viewer"');
    expect(pdfHtml).toContain(`src="${leafletFileApiPath(PDF_ID)}`);
    expect(pdfHtml).toContain("/api/letaky/11111111-1111-4111-8111-111111111111/file");
    expect(pdfHtml).not.toContain("/nabidky");
    expect(pdfHtml).not.toContain("/obchody");

    const imageHtml = renderToStaticMarkup(
      createElement(LeafletViewer, { leaflet: liveLeaflet() }),
    );
    expect(imageHtml).toContain(`src="${leafletFileApiPath(LIVE_ID)}"`);
    expect(imageHtml).toContain("<img");
  });

  it("6. missing stored document is an explicit missing state, not a fake file", () => {
    const html = renderToStaticMarkup(
      createElement(LeafletViewer, {
        leaflet: liveLeaflet({
          hasStoredDocument: false,
          coverHref: null,
          sourceUrl: null,
        }),
      }),
    );
    expect(html).toContain('data-testid="leaflet-viewer-missing"');
    expect(html).not.toContain("/api/letaky/");
    expect(html).not.toContain("/nabidky");
    expect(html).not.toContain("/obchody");
  });
});
