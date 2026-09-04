import { createElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ShoppingListProvider } from "@/hooks/useShoppingList";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import type { OfferRow } from "@/lib/offerDisplay";
import { HomeLeafletsBlock } from "./HomeCenitoBlocks";
import {
  HomeLandingLiveProvider,
  HomeLandingOffers,
} from "./HomeLandingOffers";
import { HomeLeafletsBlockLive } from "./HomeLeafletsBlockLive";
import { LetakyCatalogGrid } from "./letaky/LetakyPageStates";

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

const PRICE_RE = /\d+(?:[.,]\d+)?\s*Kč/;

/** Production 2026-09-04 homepage “Akční letáky” cards the user screenshotted. */
const screenshotOfferCards = [
  ["519", "globus", "Mražená zelenina", "34,9 Kč", "/nabidky/mrazena-zelenina-350-g-globus-519"],
  ["517", "albert", "Mražená pizza", "61,7 Kč", "/nabidky/mrazena-pizza-320-g-albert-517"],
  ["515", "globus", "Sušenky Opavia", "25,4 Kč", "/nabidky/susenky-opavia-350-g-globus-515"],
  ["514", "penny", "Sušenky Opavia", "25,4 Kč", "/nabidky/susenky-opavia-350-g-penny-514"],
  ["510", "albert", "Čokoláda Milka", "27,7 Kč", "/nabidky/cokolada-milka-100-g-albert-510"],
  ["508", "globus", "Čaj ovocný Pickwick", "34,9 Kč", "/nabidky/caj-ovocny-pickwick-20-ks-globus-508"],
  ["506", "albert", "Káva Tchibo Family", "123,5 Kč", "/nabidky/kava-tchibo-family-250-g-albert-506"],
  ["501", "globus", "Káva Jacobs Velvet", "152,9 Kč", "/nabidky/kava-jacobs-velvet-200-g-globus-501"],
] as const;

function screenshotAsLeaflets(): ActiveLeaflet[] {
  return screenshotOfferCards.map(([id, store, title, price, href]) => ({
    id,
    retailerId: store,
    retailerName: store,
    title,
    validFrom: "2026-05-18",
    validTo: "2026-10-10",
    validLabel: price,
    href,
    coverHref: null,
    sourceUrl: null,
    pageCount: null,
    mimeKind: "unknown" as const,
    hasStoredDocument: false,
  })) as unknown as ActiveLeaflet[];
}

function offer(id: string, name: string, store = "globus"): OfferRow {
  return {
    id,
    store_id: store,
    extracted_name: name,
    normalized_name: name.toLowerCase(),
    product_name: name,
    store_name: store,
    price_after_sale: 25.4,
    price_total: 34.9,
    brand: null,
    category: null,
    unit_price_value: null,
    unit_price_unit: null,
    review_status: "published",
    review_reason: null,
  };
}

function leafletsSection(html: string): string {
  const match = html.match(
    /<section[^>]*(?:data-testid="home-leaflets-section"|aria-labelledby="home-leaflets-heading")[^>]*>[\s\S]*?<\/section>/,
  );
  return match?.[0] ?? "";
}

function source(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

describe("homepage Akční letáky must not render product offers", () => {
  it("wiring never feeds OfferRow / nabidky into the leaflets slot", () => {
    const block = source("./HomeCenitoBlocks.tsx");
    const leafletsFn = block.slice(block.indexOf("export function HomeLeafletsBlock"));
    const leafletsBody = leafletsFn.slice(
      0,
      leafletsFn.indexOf("export function HomeRecommendedProductsBlock"),
    );
    expect(leafletsBody).toContain("selectRenderableHomeLeaflets");
    expect(leafletsBody).toContain("LEAFLET_CATALOG_PATH");
    expect(leafletsBody).toContain("Akční letáky");
    expect(leafletsBody).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(leafletsBody).toContain("Všechny akce");
    expect(leafletsBody).not.toContain("Všechny letáky");
    expect(leafletsBody).not.toContain("Aktuální letáky obchodů, které má Šetřík právě k dispozici.");
    expect(leafletsBody).not.toContain("OfferRow");
    expect(leafletsBody).not.toContain("buildOfferSlug");
    expect(leafletsBody).not.toContain("offers.slice");
    expect(leafletsBody).not.toContain("/nabidky");
    expect(leafletsBody).not.toContain("/akce");
    expect(leafletsBody).not.toContain("/obchody/");
    expect(leafletsBody).not.toContain("Kč");
    expect(leafletsBody).not.toContain("fallbackLeafletStores");

    const live = source("./HomeLeafletsBlockLive.tsx");
    expect(live).toContain("ACTIVE_LEAFLETS_API_PATH");
    expect(live).toContain("selectRenderableHomeLeaflets");
    expect(live).not.toContain("useHomeOffersLive");
    expect(live).not.toContain("view.offers");
    expect(live).not.toContain("OfferRow");
    expect(live).not.toContain("HomeOffersLive");

    const landing = source("./HomeLandingOffers.tsx");
    expect(landing).not.toContain("HomeLeafletsBlock");
    expect(landing).not.toContain("offers.slice(0, 8)");

    const feed = source("./HomeFeedView.tsx");
    expect(feed).toContain("<HomeLeafletsBlockLive");
    expect(feed).not.toContain("<HomeLeafletsBlock offers=");
    expect(feed).not.toContain("HomeLeafletsBlock offers={view.offers}");
  });

  it("drops the live production screenshot cards instead of showing /nabidky prices", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, {
        state: "live",
        leaflets: screenshotAsLeaflets(),
      }),
    );
    const section = leafletsSection(html);

    expect(section).toContain("Akční letáky");
    expect(section).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(section).toContain('data-home-leaflets-state="empty"');
    expect(section).toContain('href="/letaky"');
    expect(section).toContain("Všechny akce");
    expect(section).not.toContain("Všechny letáky");
    expect(section).not.toContain('href="/akce"');
    expect(section).not.toContain("/nabidky/");
    expect(section).not.toContain("/obchody/");
    expect(section).not.toMatch(PRICE_RE);
    expect(section).not.toContain("Mražená zelenina");
    expect(section).not.toContain("Sušenky Opavia");
    expect(section).not.toContain("Čokoláda Milka");
    expect(section).not.toContain("leafletGrid");
  });

  it("503/empty leaflets stay empty even when the offers feed has 8 product cards", () => {
    const html = renderToStaticMarkup(
      createElement(
        ShoppingListProvider,
        null,
        createElement(
          HomeLandingLiveProvider,
          {
            initialOffers: screenshotOfferCards.map(([id, store, title]) =>
              offer(id, title, store),
            ),
            initialUnavailable: false,
            initialProductCardsByOfferId: {},
            initialStatusDateYmd: "2026-09-04",
          },
          createElement("div", null,
            createElement(HomeLandingOffers, {
              feedTitle: "Aktuální nabídky",
              feedLead: "Orientační přehled aktuálních letákových nabídek.",
            }),
            createElement(HomeLeafletsBlockLive),
          ),
        ),
      ),
    );

    const section = leafletsSection(html);
    expect(section).toContain("Akční letáky");
    expect(section).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(section).toContain("Všechny akce");
    expect(section).toContain('data-home-leaflets-state="loading"');
    expect(section).toContain('href="/letaky"');
    expect(section).not.toContain("Všechny letáky");
    expect(section).not.toContain("/nabidky/");
    expect(section).not.toContain("/obchody/");
    expect(section).not.toMatch(PRICE_RE);
    expect(section).not.toContain("Mražená zelenina");

    expect(html).toContain("/nabidky/");
    expect(html).toMatch(PRICE_RE);
  });

  it("real leaflet card in the rail goes to /letaky/[uuid] with cover, retailer, title and validity", () => {
    const leaflet: ActiveLeaflet = {
      id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      retailerId: "penny",
      retailerName: "Penny",
      title: "Penny: akční leták",
      validFrom: "2026-09-01",
      validTo: "2026-09-07",
      validLabel: "01.09.2026–07.09.2026",
      href: "/letaky/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      coverHref: "/api/letaky/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee/cover",
      sourceUrl: "https://www.penny.cz/letak.webp",
      pageCount: 1,
      mimeKind: "image",
      hasStoredDocument: true,
    };
    const html = renderToStaticMarkup(
      createElement(HomeLeafletsBlock, { state: "live", leaflets: [leaflet] }),
    );
    const section = leafletsSection(html);

    expect(section).toContain("Akční letáky");
    expect(section).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(section).toContain("Všechny akce");
    expect(section).toContain('href="/letaky"');
    expect(section).toContain('href="/letaky/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"');
    expect(section).toContain('src="/api/letaky/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee/cover"');
    expect(section).toContain("Penny");
    expect(section).toContain("Penny: akční leták");
    expect(section).toContain("01.09.2026–07.09.2026");
    expect(section).not.toContain("/nabidky/");
    expect(section).not.toContain("/obchody/");
    expect(section).not.toMatch(PRICE_RE);
  });

  it("catalog grid also refuses offer-shaped cards", () => {
    const html = renderToStaticMarkup(
      createElement(LetakyCatalogGrid, { leaflets: screenshotAsLeaflets() }),
    );
    expect(html).toContain('data-testid="letaky-empty-state"');
    expect(html).not.toContain("/nabidky/");
    expect(html).not.toMatch(PRICE_RE);
    expect(html).not.toContain("Sušenky Opavia");
  });
});
