import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HomeLandingOffers } from "./HomeLandingOffers";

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

describe("HomeLandingOffers", () => {
  it("prázdný statický bake neukáže dočasně nedostupné, dokud nedoběhne live API", () => {
    const html = renderToStaticMarkup(
      createElement(HomeLandingOffers, {
        initialOffers: [],
        initialUnavailable: true,
        initialProductCardsByOfferId: {},
        initialStatusDateYmd: "2026-09-03",
        feedTitle: "Aktuální nabídky",
        feedLead: "Orientační přehled aktuálních letákových nabídek.",
      }),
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
});
