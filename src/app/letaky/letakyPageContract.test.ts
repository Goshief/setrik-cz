import { createElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  LetakyEmptyState,
  LetakyErrorState,
  LetakyCatalogGrid,
} from "./LetakyPageStates";
import { LetakyCatalogView } from "./LetakyCatalogView";
import { LetakyRetailerFilter } from "./LetakyRetailerFilter";
import LetakyLoading from "./loading";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";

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

const LIDLS_ID = "11111111-1111-4111-8111-111111111111";
const PENNY_ID = "22222222-2222-4222-8222-222222222222";
const EXPIRED_ID = "33333333-3333-4333-8333-333333333333";
const TODAY = "2026-09-04";

function leaflet(
  overrides: Partial<ActiveLeaflet> & Pick<ActiveLeaflet, "id" | "retailerId" | "retailerName">,
): ActiveLeaflet {
  return {
    title: `${overrides.retailerName}: akční leták`,
    validFrom: "2026-09-01",
    validTo: "2026-09-07",
    validLabel: "01.09.2026–07.09.2026",
    href: `/letaky/${overrides.id}`,
    coverHref: null,
    sourceUrl: `https://www.example.cz/${overrides.retailerId}.pdf`,
    pageCount: 8,
    mimeKind: "pdf",
    hasStoredDocument: true,
    ...overrides,
  };
}

const lidl = leaflet({
  id: LIDLS_ID,
  retailerId: "lidl",
  retailerName: "Lidl",
  title: "Lidl: akční leták od čtvrtka",
  pageCount: 12,
});

const penny = leaflet({
  id: PENNY_ID,
  retailerId: "penny",
  retailerName: "PENNY",
  title: "PENNY: akční leták",
  pageCount: 1,
  coverHref: `/api/letaky/${PENNY_ID}/cover`,
  mimeKind: "image",
});

const expired = leaflet({
  id: EXPIRED_ID,
  retailerId: "kaufland",
  retailerName: "Kaufland",
  title: "Kaufland: starý leták",
  validFrom: "2026-08-01",
  validTo: "2026-08-31",
  validLabel: "01.08.2026–31.08.2026",
});

describe("/letaky route states", () => {
  it("zobrazuje srozumitelný průběžný stav načítání", () => {
    const html = renderToStaticMarkup(createElement(LetakyLoading));
    expect(html).toContain('role="status"');
    expect(html).toContain('data-testid="letaky-loading-state"');
    expect(html).toContain("Načítáme letáky");
    expect(html).toContain("<h1>Letáky</h1>");
    expect(html).not.toContain("Všechny letáky");
  });

  it("odliší prázdný katalog od chyby a neukáže falešné obchody", () => {
    const empty = renderToStaticMarkup(createElement(LetakyEmptyState));
    expect(empty).toContain('data-testid="letaky-empty-state"');
    expect(empty).toContain("Teď nemáme žádný aktuálně platný leták");
    expect(empty).toContain('href="/akce"');
    expect(empty).not.toContain("Lidl");
    expect(empty).not.toContain("Kaufland");
    expect(empty).not.toContain('href="/nabidky/');
    expect(empty).not.toContain("/obchody");

    const error = renderToStaticMarkup(createElement(LetakyErrorState));
    expect(error).toContain('role="alert"');
    expect(error).toContain('data-testid="letaky-error-state"');
    expect(error).toContain('href="/letaky"');
    expect(error).not.toContain("Žádný aktuálně platný leták");
    expect(error).not.toContain("/obchody");
    expect(error).not.toContain("/nabidky");
  });

  it("katalog hydratuje z /api/letaky a detail otevírá dokument přes serverový signed URL", () => {
    const catalog = readFileSync(new URL("./LetakyCatalogLive.tsx", import.meta.url), "utf8");
    const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    const detail = readFileSync(new URL("./[id]/page.tsx", import.meta.url), "utf8");
    const viewer = readFileSync(new URL("./[id]/LeafletViewer.tsx", import.meta.url), "utf8");
    const fileRoute = readFileSync(
      new URL("../api/letaky/[id]/file/route.ts", import.meta.url),
      "utf8",
    );
    const fileAccess = readFileSync(
      new URL("../../lib/leafletDocumentAccess.ts", import.meta.url),
      "utf8",
    );
    expect(page).toContain("loadActiveLeaflets");
    expect(page).toContain("export const revalidate = 900");
    expect(page).toContain("LetakyCatalogLive");
    expect(page).not.toContain("LetakyErrorState");
    expect(catalog).toContain("ACTIVE_LEAFLETS_API_PATH");
    expect(catalog).toContain("letakyCatalogPath");
    expect(catalog).not.toContain("/obchody");
    expect(catalog).not.toContain("/nabidky");
    expect(detail).toContain("loadActiveLeafletById");
    expect(detail).toContain("loadActiveOffersForLeaflet");
    expect(detail).toContain("offerDetailPath(buildOfferSlug(offer))");
    expect(viewer).toContain("leafletFileApiPath");
    expect(fileRoute).toContain("resolveLeafletFileUrl");
    expect(fileAccess).toContain("createSignedUrl");
    expect(fileAccess).toContain("getSupabaseAdmin");
    expect(fileRoute).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE");
  });
});

describe("/letaky catalog cards and retailer filter", () => {
  it("karty vedou na /letaky/[id] a nikdy na /nabidky ani /obchody", () => {
    const html = renderToStaticMarkup(
      createElement(LetakyCatalogGrid, { leaflets: [lidl, penny] }),
    );
    expect(html).toContain(`href="/letaky/${LIDLS_ID}"`);
    expect(html).toContain(`href="/letaky/${PENNY_ID}"`);
    expect(html).toContain('data-testid="letaky-catalog-card"');
    expect(html).toContain("Lidl: akční leták od čtvrtka");
    expect(html).toContain("01.09.2026–07.09.2026");
    expect(html).toContain("12 stran");
    expect(html).toContain("1 strana");
    expect(html).toContain(`src="/api/letaky/${PENNY_ID}/cover"`);
    expect(html).not.toContain("/nabidky");
    expect(html).not.toContain("/obchody");
    expect(html).not.toContain("href=\"/akce");
  });

  it("horizontální filtr ukáže Všechny a jen retailery s aktuálním letákem", () => {
    const html = renderToStaticMarkup(
      createElement(LetakyCatalogView, {
        leaflets: [lidl, penny, expired],
        selectedRetailer: null,
        onSelectRetailer: () => undefined,
        todayYmd: TODAY,
      }),
    );
    expect(html).toContain("<h1>Letáky</h1>");
    expect(html).not.toContain("Všechny letáky");
    expect(html).toContain('data-testid="letaky-retailer-filter"');
    expect(html).toContain("Všechny");
    expect(html).toContain("Lidl");
    expect(html).toContain("PENNY");
    expect(html).not.toContain("Kaufland");
    expect(html).toContain("<button");
    expect(html).toContain('data-retailer="lidl"');
    expect(html).toContain('data-retailer="penny"');
    expect(html).not.toContain('data-retailer="kaufland"');
    expect(html).not.toContain('href="/obchody/');
    expect(html).not.toContain('href="/obchody/lidl"');
    expect(html).not.toContain("/nabidky");
  });

  it("chip vybraného obchodu filtruje mřížku a nenačítá /obchody", () => {
    const html = renderToStaticMarkup(
      createElement(LetakyCatalogView, {
        leaflets: [lidl, penny],
        selectedRetailer: "lidl",
        onSelectRetailer: () => undefined,
        todayYmd: TODAY,
      }),
    );
    expect(html).toContain(`href="/letaky/${LIDLS_ID}"`);
    expect(html).not.toContain(`href="/letaky/${PENNY_ID}"`);
    expect(html).toContain("Lidl: akční leták od čtvrtka");
    expect(html).not.toContain("PENNY: akční leták");
    expect(html).toContain('data-retailer="penny"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).not.toContain("/obchody");
    expect(html).not.toContain("/nabidky");
  });

  it("expirovaný leták se v katalogu nevykreslí, i když ho volající předá", () => {
    const html = renderToStaticMarkup(
      createElement(LetakyCatalogView, {
        leaflets: [lidl, expired],
        selectedRetailer: null,
        onSelectRetailer: () => undefined,
        todayYmd: TODAY,
      }),
    );
    expect(html).toContain(`href="/letaky/${LIDLS_ID}"`);
    expect(html).not.toContain(`href="/letaky/${EXPIRED_ID}"`);
    expect(html).not.toContain("Kaufland: starý leták");
    expect(html).not.toContain("01.08.2026–31.08.2026");
  });

  it("filtrové chipy jsou tlačítka, ne odkazy na stránky obchodů", () => {
    const html = renderToStaticMarkup(
      createElement(LetakyRetailerFilter, {
        retailers: [
          { id: "lidl", name: "Lidl" },
          { id: "penny", name: "PENNY" },
        ],
        selectedRetailer: null,
        onSelect: () => undefined,
      }),
    );
    expect(html).toContain("Všechny");
    expect(html).toContain("<button");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("/obchody");
    expect(html).not.toContain("/nabidky");
    expect(html).not.toContain('href="/letaky?retailer=lidl"');
  });
});
