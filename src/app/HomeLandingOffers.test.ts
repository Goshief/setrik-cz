import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ShoppingListProvider } from "@/hooks/useShoppingList";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  HomeCartStripLive,
  HomeLandingLiveProvider,
  HomeLandingOffers,
  HomeShoppingListPanelLive,
} from "./HomeLandingOffers";
import { HomeLeafletsBlockLive } from "./HomeLeafletsBlockLive";

vi.mock("@/lib/supabaseClient", () => ({
  isSupabaseConfigured: () => false,
}));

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

const providerProps = {
  initialUnavailable: true,
  initialProductCardsByOfferId: {},
  initialStatusDateYmd: "2026-09-03",
};

function offer(id: string, name: string): OfferRow {
  return {
    id,
    store_id: "lidl",
    extracted_name: name,
    normalized_name: name.toLowerCase(),
    product_name: name,
    store_name: "Lidl",
    price_after_sale: 39.9,
    price_total: 49.9,
    brand: null,
    category: null,
    unit_price_value: null,
    unit_price_unit: null,
    review_status: "published",
    review_reason: null,
  };
}

describe("HomeLandingOffers", () => {
  it("prázdný statický bake neukáže dočasně nedostupné, dokud nedoběhne live API", () => {
    const html = renderToStaticMarkup(
      createElement(
        HomeLandingLiveProvider,
        { ...providerProps, initialOffers: [] },
        createElement(HomeLandingOffers, {
          feedTitle: "Aktuální nabídky",
          feedLead: "Orientační přehled aktuálních letákových nabídek.",
        }),
      ),
    );

    expect(html).toContain("Doporučené produkty");
    expect(html).toContain("Aktuální nabídky");
    expect(html).toContain('data-home-recommended-state="loading"');
    expect(html).toContain('data-home-offers-state="loading"');
    expect(html).toContain('data-home-feed-state="loading"');
    expect(html).toContain("Načítáme nabídky…");
    expect(html).not.toContain("Aktuální produkty jsou dočasně nedostupné.");
    expect(html).not.toContain("Načítáme aktuální produkty přímo z databáze nabídek.");
  });

  it("hydrates recommended products, carousel, and leaflets from the same live view", () => {
    const baked = [offer("42", "Máslo 250 g")];
    const html = renderToStaticMarkup(
      createElement(
        ShoppingListProvider,
        null,
        createElement(
          HomeLandingLiveProvider,
          {
            ...providerProps,
            initialOffers: baked,
            initialUnavailable: false,
          },
          createElement("div", null,
            createElement(HomeCartStripLive),
            createElement(HomeLandingOffers, {
              feedTitle: "Aktuální nabídky",
              feedLead: "Orientační přehled aktuálních letákových nabídek.",
            }),
            createElement(HomeShoppingListPanelLive),
            createElement(HomeLeafletsBlockLive),
          ),
        ),
      ),
    );

    expect(html).toContain("Doporučené produkty");
    expect(html).toContain("Aktuální nabídky");
    expect(html).toContain("Máslo 250 g");
    expect(html).toContain('data-home-feed-state="live"');
    expect(html).toContain("Můj nákupní seznam");
    expect(html).toContain("Akční letáky");
    expect(html).toContain("Aktuální akce z obchodů, které má Šetřík právě v nabídce.");
    expect(html).toContain("Všechny akce");
    expect(html).toContain('data-home-leaflets-state="loading"');
    expect(html).toContain('href="/letaky"');
    expect(html).toContain('href="/nabidky/');
    expect(html).not.toContain('data-home-leaflets-state="fallback"');
    expect(html).not.toContain('data-home-leaflets-state="live"');
    const leafletsSection = html.match(
      /<section[^>]*data-testid="home-leaflets-section"[^>]*>[\s\S]*?<\/section>/,
    )?.[0];
    expect(leafletsSection).toBeTruthy();
    expect(leafletsSection).toContain('data-home-leaflets-state="loading"');
    expect(leafletsSection).not.toContain("/nabidky/");
    expect(leafletsSection).not.toMatch(/\d+(?:[.,]\d+)?\s*Kč/);
    expect(leafletsSection).not.toContain("Máslo 250 g");
  });
});
