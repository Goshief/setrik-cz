import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { OfferRow } from "@/lib/offerDisplay";
import { HledaniResultsDeck } from "./HledaniResultsDeck";

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: {
    children?: import("react").ReactNode;
    href: string;
    [key: string]: unknown;
  }) => createElement("a", { href, ...props }, children),
}));
vi.mock("@/hooks/useShoppingList", () => ({ useShoppingList: () => ({ addProductFromOffer: vi.fn() }) }));
vi.mock("@/components/prehled/useWatchlist", () => ({ useWatchlist: () => ({ toggle: vi.fn(), has: () => false }) }));

function offer(id: string): OfferRow {
  return {
    id, extracted_name: `Nabídka ${id}`, normalized_name: `nabídka ${id}`,
    price_total: 25, price_standard: 30, store_id: "lidl",
    valid_from: "2026-09-01", valid_to: "2026-10-31", review_status: "published",
  } as OfferRow;
}
function render(offers: OfferRow[], cardFilter: "" | "none" | "loyalty" = "") {
  return renderToStaticMarkup(createElement(HledaniResultsDeck, {
    offers, statusDateYmd: "2026-10-02", cardFilter, timingFilter: "", detailBaseHref: "/hledani?q=mleko",
  }));
}
function expectOfferOnce(html: string, id: string) {
  expect(html.split(`Nabídka ${id}`)).toHaveLength(2);
}
function expectHonest(html: string) {
  expect(html).not.toContain("Sponzorováno");
  expect(html).not.toContain("Partner nabídka");
}

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-10-02T10:00:00Z")); });
afterEach(() => vi.useRealTimers());

describe("HledaniResultsDeck honest SSR results", () => {
  it.each([1, 2, 3, 5])("preserves all %i offers exactly once, with detail links and no fake advertising", (count) => {
    const offers = Array.from({ length: count }, (_, index) => offer(String(index + 1)));
    const html = render(offers);
    expectHonest(html);
    offers.forEach((row) => expectOfferOnce(html, String(row.id)));
    expect(html.match(/href="\/hledani\?q=mleko&amp;nabidka=/g)).toHaveLength(count);
  });

  it("preserves the second and third offers when a negative card is extracted", () => {
    const html = render([offer("1"), { ...offer("2"), valid_to: "2026-09-01" }, offer("3")]);
    expectHonest(html);
    ["1", "2", "3"].forEach((id) => expectOfferOnce(html, id));
    expect(html).toContain("Nevyplatí se: Nabídka 2");
  });

  it("respects loyalty filters without assigning advertising slots", () => {
    const offers = [offer("1"), { ...offer("2"), has_loyalty_card_price: true }, offer("3")];
    const withoutLoyalty = render(offers, "none");
    expectOfferOnce(withoutLoyalty, "1");
    expectOfferOnce(withoutLoyalty, "3");
    expect(withoutLoyalty).not.toContain("Nabídka 2");
    const withLoyalty = render(offers, "loyalty");
    expectOfferOnce(withLoyalty, "2");
    expect(withLoyalty).not.toContain("Nabídka 1");
    expect(withLoyalty).not.toContain("Nabídka 3");
    expectHonest(withoutLoyalty);
    expectHonest(withLoyalty);
  });

  it("renders an empty state for an unmatched filter and nothing for empty input", () => {
    expect(render([])).toBe("");
    expect(render([offer("1")], "loyalty")).toContain("Pro tento filtr nemáme");
  });
});
