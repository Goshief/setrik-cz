import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ShoppingListProvider } from "@/hooks/useShoppingList";
import type { OfferRow } from "@/lib/offerDisplay";
import { HomeHeroSavingsBadgeLive, HomeSavingsCardLive } from "./HomeSavingsLive";
import {
  HomeCartStripLive,
  HomeLandingLiveProvider,
  HomeLandingOffers,
  HomeLeafletsBlockLive,
  HomeShoppingListPanelLive,
} from "./HomeLandingOffers";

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
  it("never invents 128 Kč or 18 % for an empty shopping list", () => {
    const html = renderToStaticMarkup(
      createElement(
        ShoppingListProvider,
        null,
        createElement(
          HomeLandingLiveProvider,
          { ...providerProps, initialOffers: [] },
          createElement("div", null,
            createElement(HomeHeroSavingsBadgeLive),
            createElement(HomeSavingsCardLive),
          ),
        ),
      ),
    );
    expect(html).toContain("Potenciální úspora");
    expect(html).toContain('href="/jak-pocitame-usporu"');
    expect(html).toContain("Odhadovaná úspora tohoto nákupu");
    expect(html).toContain("Přidejte nabídky do nákupního seznamu");
    expect(html).not.toContain("128 Kč");
    expect(html).not.toContain("18 %");
    expect(html).toContain('href="/muj-nakupni-seznam"');
  });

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

    expect(html).not.toContain("Doporučené produkty");
    expect(html).not.toContain("Aktuální nabídky");
    expect(html).not.toContain('data-home-recommended-state="loading"');
    expect(html).not.toContain('data-home-offers-state="loading"');
    expect(html).toContain('data-home-feed-state="loading"');
    expect(html.match(/Načítáme nabídky…/g)).toHaveLength(1);
    expect(html).not.toContain("Aktuální produkty jsou dočasně nedostupné.");
    expect(html).not.toContain("Načítáme aktuální produkty přímo z databáze nabídek.");
  });

  it("hydrates recommended products and carousel while whole leaflets wait for their live API", () => {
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
    expect(html).toContain("Máslo");
    expect(html).toContain("39,90 Kč");
    expect(html).toContain('aria-label="Doporučené produkty"');
    expect(html).toContain('data-home-feed-state="live"');
    expect(html).toContain('aria-label="Aktuální nabídky"');
    expect(html).toContain("currentOffers");
    expect(html).toContain("Můj nákupní seznam");
    expect(html).toContain("Akční letáky");
    expect(html).toContain('data-home-leaflets-state="loading"');
    expect(html).toContain('href="/nabidky/');
    expect(html).not.toContain('data-home-leaflets-state="fallback"');
    expect(html).not.toContain('href="/obchody/lidl"');
  });
});
