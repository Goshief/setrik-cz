import { createElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { LeafletDetailView } from "./LeafletDetailView";
import { LeafletViewer, leafletPageCounter } from "./LeafletViewer";
import LeafletDetailNotFound from "./not-found";

const notFoundMock = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
);

const loadActiveLeafletById = vi.hoisted(() => vi.fn());
const loadActiveOffersForLeaflet = vi.hoisted(() => vi.fn());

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

vi.mock("next/navigation", () => ({
  notFound: () => notFoundMock(),
}));

vi.mock("@/lib/loadActiveLeaflets", () => ({
  loadActiveLeafletById,
  loadActiveOffersForLeaflet,
}));

const LEAFLET_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ID = "22222222-2222-4222-8222-222222222222";
const FILE_SRC = `/api/letaky/${LEAFLET_ID}/file`;

const leaflet: ActiveLeaflet = {
  id: LEAFLET_ID,
  retailerId: "lidl",
  retailerName: "Lidl",
  title: "Lidl: akční leták",
  validFrom: "2026-09-01",
  validTo: "2026-09-07",
  validLabel: "01.09.2026–07.09.2026",
  href: `/letaky/${LEAFLET_ID}`,
  coverHref: null,
  sourceUrl: "https://www.lidl.cz/letak.pdf",
  pageCount: 8,
  mimeKind: "pdf",
  hasStoredDocument: true,
};

const offers = [
  {
    id: "42",
    name: "Máslo 250 g",
    href: "/nabidky/maslo-250-g-lidl-42",
    storeName: "Lidl",
  },
];

function source(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

function fragmentByTestId(html: string, testId: string): string {
  const start = html.indexOf(`data-testid="${testId}"`);
  expect(start).toBeGreaterThan(-1);
  return html.slice(start);
}

describe("/letaky/[id] leaflet detail", () => {
  beforeEach(() => {
    notFoundMock.mockClear();
    loadActiveLeafletById.mockReset();
    loadActiveOffersForLeaflet.mockReset();
  });

  it("renders the requested leaflet id, retailer, title, validity, page count and in-app viewer", () => {
    const html = renderToStaticMarkup(
      createElement(LeafletDetailView, { leaflet, offers }),
    );

    expect(html).toContain('data-testid="leaflet-detail-page"');
    expect(html).toContain(`data-leaflet-id="${LEAFLET_ID}"`);
    expect(html).not.toContain(OTHER_ID);
    expect(html).toContain("Lidl");
    expect(html).toContain("Lidl: akční leták");
    expect(html).toContain("Platnost 01.09.2026–07.09.2026");
    expect(html).toContain("Počet stran: 8 stran");
    expect(html).toContain('href="/letaky"');
    expect(html).toContain("Zpět na letáky");
    expect(html).toContain('data-testid="leaflet-viewer"');
    expect(html).toContain(`src="${FILE_SRC}#page=1"`);
    expect(html).toContain("Předchozí");
    expect(html).toContain("Další");
    expect(html).toContain("1 / 8");
    expect(html).not.toContain("window.open");
    expect(html).not.toContain('target="_self"');
  });

  it("keeps the original source as a secondary action labeled Otevřít originál", () => {
    const html = renderToStaticMarkup(
      createElement(LeafletDetailView, { leaflet, offers }),
    );
    const card = fragmentByTestId(html, "leaflet-detail-card");
    const sourceAnchor = html.match(
      /<a[^>]*data-testid="leaflet-source-link"[^>]*>Otevřít originál<\/a>/,
    )?.[0];

    expect(html).toContain("Otevřít originál");
    expect(html).not.toContain("Otevřít původní zdroj");
    expect(card.indexOf('data-testid="leaflet-viewer"')).toBeGreaterThan(-1);
    expect(card.indexOf('data-testid="leaflet-viewer"')).toBeLessThan(
      card.indexOf('data-testid="leaflet-source-link"'),
    );
    expect(sourceAnchor).toBeTruthy();
    expect(sourceAnchor).toContain(`href="${leaflet.sourceUrl}"`);
    expect(sourceAnchor).toContain('target="_blank"');
    expect(sourceAnchor).toContain('rel="noopener noreferrer"');
    expect(html).not.toMatch(/<meta[^>]+http-equiv="refresh"/i);
    expect(source("./LeafletViewer.tsx")).not.toContain("window.location");
    expect(source("./LeafletViewer.tsx")).not.toContain("window.open");
  });

  it("puts product links only in Akce z tohoto letáku, never in the leaflet card", () => {
    const html = renderToStaticMarkup(
      createElement(LeafletDetailView, { leaflet, offers }),
    );
    const cardStart = html.indexOf('data-testid="leaflet-detail-card"');
    const offersStart = html.indexOf('data-testid="leaflet-offers"');
    expect(cardStart).toBeGreaterThan(-1);
    expect(offersStart).toBeGreaterThan(cardStart);

    const cardHtml = html.slice(cardStart, offersStart);
    const offersHtml = html.slice(offersStart);

    expect(cardHtml).not.toContain("/nabidky/");
    expect(cardHtml).not.toContain("Máslo 250 g");
    expect(offersHtml).toContain("Akce z tohoto letáku");
    expect(offersHtml).toContain('href="/nabidky/maslo-250-g-lidl-42"');
    expect(offersHtml).toContain("Máslo 250 g");
  });

  it("omits the product section when the leaflet has no linked offers", () => {
    const html = renderToStaticMarkup(
      createElement(LeafletDetailView, { leaflet, offers: [] }),
    );
    expect(html).not.toContain("Akce z tohoto letáku");
    expect(html).not.toContain("/nabidky/");
    expect(html).not.toContain('data-testid="leaflet-offers"');
  });

  it("viewer uses the in-app file route without service-role credentials", () => {
    const viewerHtml = renderToStaticMarkup(createElement(LeafletViewer, { leaflet }));
    const viewerSource = source("./LeafletViewer.tsx");

    expect(viewerHtml).toContain('data-testid="leaflet-viewer"');
    expect(viewerHtml).toContain("<iframe");
    expect(viewerHtml).toContain(`src="${FILE_SRC}#page=1"`);
    expect(viewerHtml).toContain('data-testid="leaflet-page-counter"');
    expect(viewerHtml).toContain("1 / 8");
    expect(leafletPageCounter(1, 8)).toBe("1 / 8");
    expect(viewerSource).toContain("leafletFileApiPath");
    expect(viewerSource).toContain("onTouchStart");
    expect(viewerSource).toContain("onTouchEnd");
    expect(viewerSource).not.toContain("SUPABASE_SERVICE_ROLE");
    expect(viewerSource).not.toContain("getSupabaseAdmin");
    expect(viewerSource).not.toContain("createSignedUrl");
    expect(viewerSource).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE");
  });

  it("image leaflets render an in-app img against the file route", () => {
    const imageLeaflet: ActiveLeaflet = {
      ...leaflet,
      mimeKind: "image",
      pageCount: 1,
    };
    const html = renderToStaticMarkup(createElement(LeafletViewer, { leaflet: imageLeaflet }));
    expect(html).toContain("<img");
    expect(html).toContain(`src="${FILE_SRC}"`);
    expect(html).not.toContain("<iframe");
    expect(html).toContain("1 / 1");
  });

  it("does not auto-open the retailer website when only an external source exists", () => {
    const externalOnly: ActiveLeaflet = {
      ...leaflet,
      hasStoredDocument: false,
    };
    const html = renderToStaticMarkup(
      createElement(LeafletDetailView, { leaflet: externalOnly, offers: [] }),
    );
    expect(html).toContain('data-testid="leaflet-viewer-external-only"');
    expect(html).not.toContain("<iframe");
    expect(html).toContain("Otevřít originál");
    expect(html).toContain(`href="${leaflet.sourceUrl}"`);
  });

  it("shows a 404 page for a missing leaflet and rejects invalid ids", () => {
    const html = renderToStaticMarkup(createElement(LeafletDetailNotFound));
    expect(html).toContain('data-testid="leaflet-detail-not-found-state"');
    expect(html).toContain("Leták nebyl nalezen");
    expect(html).toContain('href="/letaky"');
    expect(isLeafletDocumentId(LEAFLET_ID)).toBe(true);
    expect(isLeafletDocumentId("not-a-leaflet")).toBe(false);
    expect(isLeafletDocumentId("42")).toBe(false);

    const pageSource = source("./page.tsx");
    expect(pageSource).toContain("isLeafletDocumentId(id)");
    expect(pageSource).toContain("notFound()");
    expect(pageSource).toContain('loaded.kind === "not_found"');
    expect(pageSource).toContain("loadActiveLeafletById");
    expect(pageSource).toContain("loadActiveOffersForLeaflet");
  });

  it("page loads the matching leaflet id and 404s when it is missing", async () => {
    const { default: LeafletDetailPage } = await import("./page");

    loadActiveLeafletById.mockResolvedValue({
      kind: "ok",
      leaflet,
      document: { id: LEAFLET_ID },
    });
    loadActiveOffersForLeaflet.mockResolvedValue([]);

    const html = renderToStaticMarkup(
      await LeafletDetailPage({ params: Promise.resolve({ id: LEAFLET_ID }) }),
    );
    expect(loadActiveLeafletById).toHaveBeenCalledWith(LEAFLET_ID);
    expect(html).toContain(`data-leaflet-id="${LEAFLET_ID}"`);
    expect(html).toContain("Lidl: akční leták");
    expect(html).toContain(`src="${FILE_SRC}#page=1"`);

    loadActiveLeafletById.mockResolvedValue({ kind: "not_found" });
    await expect(
      LeafletDetailPage({
        params: Promise.resolve({ id: OTHER_ID }),
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalled();

    notFoundMock.mockClear();
    await expect(
      LeafletDetailPage({
        params: Promise.resolve({ id: "not-a-uuid" }),
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(loadActiveLeafletById).not.toHaveBeenCalledWith("not-a-uuid");
    expect(notFoundMock).toHaveBeenCalled();
  });
});
