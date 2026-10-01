import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { OfferRow } from "@/lib/offerDisplay";
import { HledaniResultsDeck } from "./HledaniResultsDeck";

vi.mock("next/link", () => ({
  __esModule: true,
  default: ({
    children,
    href,
    ...props
  }: {
    children?: import("react").ReactNode;
    href: string;
    [key: string]: unknown;
  }) => createElement("a", { href, ...props }, children),
}));

vi.mock("@/hooks/useShoppingList", () => ({
  useShoppingList: () => ({
    addProductFromOffer: vi.fn(),
  }),
}));

vi.mock("@/components/prehled/useWatchlist", () => ({
  useWatchlist: () => ({
    toggle: vi.fn(),
    has: () => false,
  }),
}));

describe("HledaniResultsDeck — honest search results without fake sponsored badges", () => {
  it("renders standard cards and does not render Sponzorováno or Partner labels", () => {
    const mockOffers: OfferRow[] = [
      {
        id: "1",
        extracted_name: "Mléko 1l",
        price_total: "25",
        store_id: "albert",
      } as OfferRow,
      {
        id: "2",
        extracted_name: "Mléko 1l druhý",
        price_total: "22",
        store_id: "billa",
      } as OfferRow,
      {
        id: "3",
        extracted_name: "Mléko 1l třetí",
        price_total: "20",
        store_id: "lidl",
      } as OfferRow,
    ];

    const html = renderToStaticMarkup(
      createElement(HledaniResultsDeck, {
        offers: mockOffers,
        statusDateYmd: "2026-09-04",
        cardFilter: "",
        timingFilter: "",
        detailBaseHref: "/hledani?q=mleko",
      }),
    );

    expect(html).not.toContain("Sponzorováno");
    expect(html).not.toContain("Partner nabídka");
    expect(html).toContain("Mléko 1l");
  });
});
