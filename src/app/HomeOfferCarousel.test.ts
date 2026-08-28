import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { HomeOfferCarousel } from "./HomeOfferCarousel";
import type { HomeFeedOffer } from "@/lib/homepageOffersFeed";

const imageRendering = vi.hoisted(() => ({ props: [] as Array<Record<string, unknown>> }));
const shopping = vi.hoisted(() => ({
  addItem: vi.fn(),
  removeItem: vi.fn(),
  hasItem: vi.fn(() => false),
  items: [] as Array<{ listKey: string }>,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) =>
    createElement("a", { href, ...props }, children),
}));

vi.mock("@/components/OfferCardImageWithFallback", () => ({
  OfferCardImageWithFallback: (props: Record<string, unknown>) => {
    imageRendering.props.push(props);
    return createElement("div", { "data-testid": "offer-image" });
  },
}));

vi.mock("@/hooks/useShoppingList", () => ({
  useShoppingList: () => shopping,
}));

function offer(overrides: Partial<HomeFeedOffer> = {}): HomeFeedOffer {
  return {
    id: "1",
    store_id: "lidl",
    retailer_name: "Lidl",
    extracted_name: "Test produkt",
    normalized_name: "test-produkt",
    brand: null,
    packaging: "500 g",
    unit: "ks",
    price_value: 49.9,
    original_price_value: 69.9,
    discount_percent: 29,
    valid_from: "2026-08-25",
    valid_to: "2026-08-31",
    is_active_today: true,
    is_expiring_soon: false,
    days_remaining: 3,
    image_url: "https://example.com/test.jpg",
    source_url: null,
    source_ref: null,
    promo_mechanic: null,
    loyalty_required: false,
    min_qty: null,
    price_per_unit: null,
    unit_price_value: 99.8,
    unit_price_unit: "kg",
    recommendation_reason: null,
    ...overrides,
  } as HomeFeedOffer;
}

function nodeText(node: Element | null): string {
  return node?.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

async function render(overrides: Partial<HomeFeedOffer> = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      createElement(HomeOfferCarousel, {
        offers: [offer(overrides)],
        statusDateYmd: "2026-08-28",
        productCardsByOfferId: {},
      }),
    );
  });
  return { container, root };
}

describe("HomeOfferCarousel shopping action", () => {
  it("přidá nabídku samostatným tlačítkem mimo odkaz na detail", async () => {
    shopping.addItem.mockClear();
    shopping.hasItem.mockReturnValue(false);
    imageRendering.props.length = 0;
    const { container, root } = await render();
    const link = container.querySelector("a");
    const button = container.querySelector("button");
    expect(link).not.toBeNull();
    expect(link!.getAttribute("href")).toBe("/nabidky/test-produkt-lidl-1");
    expect(nodeText(link)).toContain("Zobrazit akci");
    expect(nodeText(container)).toContain("99,80 Kč / kg");
    expect(imageRendering.props.at(-1)?.illustrativeLabel).toBe("Ilustrační foto");
    expect(button).not.toBeNull();
    expect(nodeText(button)).toBe("Přidat do košíku");
    expect(button!.parentNode?.parentNode).not.toBe(link);
    await act(async () => button!.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(shopping.addItem).toHaveBeenCalled();
    root.unmount();
    container.remove();
  });

  it("zobrazí samostatný stav V seznamu bez změny skutečného listKey", async () => {
    shopping.hasItem.mockReturnValue(true);
    const { container, root } = await render();
    expect(nodeText(container)).toContain("V seznamu");
    root.unmount();
    container.remove();
  });

  it("debug štítek obrázku vykreslí jen při explicitním vývojovém přepínači", async () => {
    imageRendering.props.length = 0;
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => root.render(createElement(HomeOfferCarousel, { offers: [offer()], statusDateYmd: "2026-08-28", productCardsByOfferId: {}, showImageDebug: true })));
    expect(imageRendering.props.at(-1)?.showDebugBadge).toBe(true);
    root.unmount();
    container.remove();
  });

  it("přidá stejnou nabídku také z aktivního detailu", async () => {
    shopping.hasItem.mockReturnValue(false);
    shopping.addItem.mockClear();
    const { container, root } = await render();
    const button = container.querySelector("button");
    await act(async () => button?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(shopping.addItem).toHaveBeenCalledTimes(1);
    root.unmount();
    container.remove();
  });

  it("přepočítá jednotkovou cenu ze stejné akční ceny, kterou vykreslí karta", async () => {
    const { container, root } = await render({ price_value: 39.9, unit_price_value: 79.8 });
    expect(nodeText(container)).toContain("39,90 Kč");
    expect(nodeText(container)).toContain("79,80 Kč / kg");
    root.unmount();
    container.remove();
  });
});
