// @vitest-environment jsdom
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { HomeOfferCarousel } from "./HomeOfferCarousel";
import type { OfferRow } from "@/lib/offerDisplay";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const imageRendering = vi.hoisted(() => ({ props: [] as Array<Record<string, unknown>> }));
const shopping = vi.hoisted(() => ({
  addProductFromOffer: vi.fn(),
  previewKeyForOffer: vi.fn(() => "offer:1"),
  entries: [] as Array<{ listKey: string }>,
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
  useShoppingList: () => ({
    addProductFromOffer: shopping.addProductFromOffer,
    previewKeyForOffer: shopping.previewKeyForOffer,
    entries: shopping.entries,
  }),
}));

/**
 * Fixture matches the live carousel contract (`OfferRow[]`), not the retired
 * `HomeFeedOffer` view-model. Pack fields are the production source of
 * "500 g" / Kč-per-kg, so the canonical slug includes the pack segment.
 */
function offer(overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id: "1",
    store_id: "lidl",
    extracted_name: "Test produkt",
    normalized_name: "test-produkt",
    brand: null,
    category: "Test",
    price_total: 49.9,
    price_standard: 69.9,
    price_after_sale: null,
    price_with_loyalty_card: null,
    has_loyalty_card_price: false,
    promo_type: null,
    pack_unit: "g",
    pack_unit_qty: 500,
    unit_base: "g",
    unit_base_qty: 500,
    valid_from: "2026-08-25",
    valid_to: "2026-08-31",
    is_active_today: true,
    unit_price_value: 99.8,
    unit_price_unit: "CZK/kg",
    image_url: "https://example.com/test.jpg",
    review_status: "approved",
    review_reason: null,
    ...overrides,
  };
}

function nodeText(node: Element | null): string {
  return node?.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

async function unmount(root: ReturnType<typeof createRoot>, container: HTMLElement) {
  await act(async () => {
    root.unmount();
  });
  container.remove();
}

async function render(overrides: Partial<OfferRow> = {}) {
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
    shopping.addProductFromOffer.mockClear();
    shopping.entries.length = 0;
    imageRendering.props.length = 0;
    const { container, root } = await render();
    const link = container.querySelector("a");
    const button = container.querySelector("button");
    expect(link).not.toBeNull();
    expect(link!.getAttribute("href")).toBe("/nabidky/test-produkt-500-g-lidl-1");
    expect(nodeText(link)).toContain("Zobrazit akci");
    expect(nodeText(container)).toContain("99,80 Kč / kg");
    expect(imageRendering.props.at(-1)?.illustrativeLabel).toBe("Ilustrační foto");
    expect(button).not.toBeNull();
    expect(nodeText(button)).toBe("Přidat do košíku");
    expect(button!.parentNode?.parentNode).not.toBe(link);
    await act(async () => button!.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(shopping.addProductFromOffer).toHaveBeenCalled();
    await unmount(root, container);
  });

  it("zobrazí samostatný stav V seznamu bez změny skutečného listKey", async () => {
    shopping.entries.splice(0, shopping.entries.length, { listKey: "offer:1" });
    const { container, root } = await render();
    expect(nodeText(container)).toContain("V seznamu");
    await unmount(root, container);
  });

  it("debug štítek obrázku vykreslí jen při explicitním vývojovém přepínači", async () => {
    const debugOffer = offer({ approved_image_key: "kureci_maso.png" });
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () =>
      root.render(
        createElement(HomeOfferCarousel, {
          offers: [debugOffer],
          statusDateYmd: "2026-08-28",
          productCardsByOfferId: {},
          showImageDebug: true,
        }),
      ),
    );
    expect(nodeText(container)).toContain("Má obrázek");
    await unmount(root, container);

    const offContainer = document.createElement("div");
    document.body.appendChild(offContainer);
    const offRoot = createRoot(offContainer);
    await act(async () =>
      offRoot.render(
        createElement(HomeOfferCarousel, {
          offers: [debugOffer],
          statusDateYmd: "2026-08-28",
          productCardsByOfferId: {},
        }),
      ),
    );
    expect(nodeText(offContainer)).not.toContain("Má obrázek");
    await unmount(offRoot, offContainer);
  });

  it("přidá stejnou nabídku také z aktivního detailu", async () => {
    shopping.entries.length = 0;
    shopping.addProductFromOffer.mockClear();
    const { container, root } = await render();
    const button = container.querySelector("button");
    await act(async () => button?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(shopping.addProductFromOffer).toHaveBeenCalledTimes(1);
    await unmount(root, container);
  });

  it("přepočítá jednotkovou cenu ze stejné akční ceny, kterou vykreslí karta", async () => {
    shopping.entries.length = 0;
    const { container, root } = await render({
      price_total: 39.9,
      unit_price_value: 79.8,
    });
    expect(nodeText(container)).toContain("39,90 Kč");
    expect(nodeText(container)).toContain("79,80 Kč / kg");
    await unmount(root, container);
  });
});
