import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import { HomeOfferCarousel } from "./HomeOfferCarousel";
import { HledaniDetailDrawer } from "./HledaniDetailDrawer";

const shopping = vi.hoisted(() => ({
  addProductFromOffer: vi.fn(),
  entries: [] as Array<{ listKey: string }>,
}));
const imageRendering = vi.hoisted(() => ({
  props: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/hooks/useShoppingList", () => ({
  useShoppingList: () => ({
    entries: shopping.entries,
    addProductFromOffer: shopping.addProductFromOffer,
    previewKeyForOffer: () => "p:1:lidl:test",
  }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { href, ...props }, children),
}));

vi.mock("@/components/OfferCardImageWithFallback", () => ({
  OfferCardImageWithFallback: (props: Record<string, unknown>) => {
    imageRendering.props.push(props);
    return createElement("span", null, "image");
  },
}));

type Listener = (event: Record<string, unknown>) => void;

class TestNode {
  nodeType: number;
  nodeName: string;
  parentNode: TestNode | null = null;
  childNodes: TestNode[] = [];
  ownerDocument: TestDocument;
  textContent = "";

  constructor(nodeType: number, nodeName: string, ownerDocument: TestDocument) {
    this.nodeType = nodeType;
    this.nodeName = nodeName;
    this.ownerDocument = ownerDocument;
  }

  appendChild(child: TestNode) {
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }

  insertBefore(child: TestNode, before: TestNode | null) {
    child.parentNode = this;
    const index = before ? this.childNodes.indexOf(before) : -1;
    if (index < 0) this.childNodes.push(child);
    else this.childNodes.splice(index, 0, child);
    return child;
  }

  removeChild(child: TestNode) {
    this.childNodes = this.childNodes.filter((node) => node !== child);
    child.parentNode = null;
    return child;
  }
}

class TestElement extends TestNode {
  tagName: string;
  namespaceURI = "http://www.w3.org/1999/xhtml";
  // React uses CSSStyleDeclaration.setProperty for custom CSS properties.
  // The lightweight test DOM must implement it for --retailer-color.
  style: Record<string, unknown> & {
    setProperty: (name: string, value: string) => void;
    removeProperty: (name: string) => string;
  } = {
    setProperty(name: string, value: string) {
      this[name] = String(value);
    },
    removeProperty(name: string) {
      const previous = String(this[name] ?? "");
      delete this[name];
      return previous;
    },
  };
  attributes = new Map<string, string>();
  listeners = new Map<string, Listener[]>();

  constructor(tagName: string, ownerDocument: TestDocument) {
    super(1, tagName.toUpperCase(), ownerDocument);
    this.tagName = tagName.toUpperCase();
  }

  setAttribute(name: string, value: string) {
    this.attributes.set(name, String(value));
  }

  removeAttribute(name: string) {
    this.attributes.delete(name);
  }

  addEventListener(type: string, listener: Listener) {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener() {}
}

class TestDocument extends TestNode {
  defaultView: { document: TestDocument; HTMLIFrameElement: new () => object };
  documentElement: TestElement;
  activeElement = null;

  constructor() {
    super(9, "#document", null as unknown as TestDocument);
    this.ownerDocument = this;
    this.documentElement = new TestElement("html", this);
    this.defaultView = {
      document: this,
      HTMLIFrameElement: class HTMLIFrameElement {},
    };
  }

  createElement(tagName: string) {
    return new TestElement(tagName, this);
  }

  createElementNS(_namespace: string, tagName: string) {
    return this.createElement(tagName);
  }

  createTextNode(text: string) {
    const node = new TestNode(3, "#text", this);
    node.textContent = text;
    return node;
  }

  addEventListener() {}
  removeEventListener() {}
}

function findElement(root: TestNode, tagName: string): TestElement | null {
  if (root instanceof TestElement && root.tagName === tagName.toUpperCase()) {
    return root;
  }
  for (const child of root.childNodes) {
    const found = findElement(child, tagName);
    if (found) return found;
  }
  return null;
}

function nodeText(root: TestNode): string {
  return [root.textContent, ...root.childNodes.map(nodeText)].join("");
}

function offer(): OfferRow {
  return {
    id: "1",
    store_id: "lidl",
    extracted_name: "Test produkt",
    normalized_name: "test produkt",
    brand: null,
    category: "Test",
    price_total: 49.9,
    unit_price_value: 99.8,
    unit_price_unit: "CZK/kg",
    review_status: null,
    review_reason: null,
  };
}

describe("HomeOfferCarousel shopping action", () => {
  beforeEach(() => {
    shopping.addProductFromOffer.mockReset();
    shopping.entries = [];
    imageRendering.props = [];
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("přidá nabídku samostatným tlačítkem mimo odkaz na detail", async () => {
    const selectedOffer = offer();
    const document = new TestDocument();
    vi.stubGlobal("window", document.defaultView);
    vi.stubGlobal("document", document);
    const container = new TestElement("div", document);
    const root = createRoot(container as unknown as Element);

    await act(async () => {
      root.render(
        createElement(HomeOfferCarousel, {
          offers: [selectedOffer],
          statusDateYmd: "2026-07-14",
        }),
      );
    });

    const link = findElement(container, "a");
    const button = findElement(container, "button");
    expect(link).not.toBeNull();
    expect(link!.attributes.get("href")).toBe(
      "/nabidky/test-produkt-lidl-1",
    );
    expect(nodeText(link!)).toContain("Porovnat obchody");
    expect(nodeText(container)).toContain("99,80 Kč / kg");
    expect(nodeText(container)).not.toMatch(/−\d+ %/);
    expect(imageRendering.props.at(-1)?.illustrativeLabel).toBe(
      "Ilustrační foto",
    );
    expect(button).not.toBeNull();
    expect(nodeText(button!)).toBe("+ Přidat do seznamu");
    expect(button!.parentNode?.parentNode).not.toBe(link);

    const clickEvent = {
      type: "click",
      target: button,
      button: 0,
      bubbles: true,
      cancelable: true,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopPropagation: vi.fn(),
    };
    for (const listener of container.listeners.get("click") ?? []) {
      listener(clickEvent);
    }

    expect(shopping.addProductFromOffer).toHaveBeenCalledTimes(1);
    expect(shopping.addProductFromOffer).toHaveBeenCalledWith(selectedOffer);

    act(() => root.unmount());
  });

  it("zobrazí samostatný stav V seznamu bez změny skutečného listKey", async () => {
    const selectedOffer = offer();
    shopping.entries = [{ listKey: "p:1:lidl:test" }];
    const document = new TestDocument();
    vi.stubGlobal("window", document.defaultView);
    vi.stubGlobal("document", document);
    const container = new TestElement("div", document);
    const root = createRoot(container as unknown as Element);

    await act(async () => {
      root.render(
        createElement(HomeOfferCarousel, {
          offers: [selectedOffer],
          statusDateYmd: "2026-07-14",
        }),
      );
    });

    const button = findElement(container, "button");
    expect(button).not.toBeNull();
    expect(nodeText(button!)).toBe("V seznamu");
    expect(button!.attributes.get("disabled")).toBe("");

    act(() => root.unmount());
  });

  it("debug štítek obrázku vykreslí jen při explicitním vývojovém přepínači", async () => {
    const selectedOffer = offer();
    const productCardsByOfferId = {
      "1": {
        id: "1",
        name: "Test produkt",
        store: "Lidl",
        imageUrl: "https://example.test/approved.png",
        imageFallbackUrl: null,
        originalPrice: 49.9,
        currentPrice: 49.9,
        hasSale: false,
        primaryPriceLabel: "Cena",
        status: "wait" as const,
        oftenDiscounted: false,
        saleSoon: false,
        prehledSection: "none" as const,
        detailSlug: "test-produkt-lidl-1",
        detailPath: "/nabidky/test-produkt-lidl-1",
      },
    };
    const document = new TestDocument();
    vi.stubGlobal("window", document.defaultView);
    vi.stubGlobal("document", document);
    const container = new TestElement("div", document);
    const root = createRoot(container as unknown as Element);

    await act(async () => {
      root.render(
        createElement(HomeOfferCarousel, {
          offers: [selectedOffer],
          statusDateYmd: "2026-07-14",
          productCardsByOfferId,
          showImageDebug: false,
        }),
      );
    });
    expect(nodeText(container)).not.toContain("Má obrázek");

    await act(async () => {
      root.render(
        createElement(HomeOfferCarousel, {
          offers: [selectedOffer],
          statusDateYmd: "2026-07-14",
          productCardsByOfferId,
          showImageDebug: true,
        }),
      );
    });
    expect(nodeText(container)).toContain("Má obrázek");

    act(() => root.unmount());
  });

  it("přidá stejnou nabídku také z aktivního detailu", async () => {
    const selectedOffer = offer();
    const document = new TestDocument();
    vi.stubGlobal("window", document.defaultView);
    vi.stubGlobal("document", document);
    const container = new TestElement("div", document);
    const root = createRoot(container as unknown as Element);

    await act(async () => {
      root.render(
        createElement(HledaniDetailDrawer, {
          offer: selectedOffer,
          statusDateYmd: "2026-07-14",
          closeHref: "/hledani",
        }),
      );
    });

    const button = findElement(container, "button");
    expect(button).not.toBeNull();

    const clickEvent = {
      type: "click",
      target: button,
      button: 0,
      bubbles: true,
      cancelable: true,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopPropagation: vi.fn(),
    };
    for (const listener of container.listeners.get("click") ?? []) {
      listener(clickEvent);
    }

    expect(shopping.addProductFromOffer).toHaveBeenCalledTimes(1);
    expect(shopping.addProductFromOffer).toHaveBeenCalledWith(selectedOffer);

    act(() => root.unmount());
  });

  it("přepočítá jednotkovou cenu ze stejné akční ceny, kterou vykreslí karta", async () => {
    const selectedOffer: OfferRow = {
      ...offer(),
      extracted_name: "Máslo 250 g",
      normalized_name: "maslo 250 g",
      price_total: 50,
      price_standard: 60,
      price_after_sale: 40,
      unit_price_value: 200,
      unit_price_unit: "CZK/kg",
      pack_qty: 0.25,
      pack_unit: "kg",
      pack_unit_qty: 0.25,
      unit_base: "kg",
      unit_base_qty: 0.25,
      valid_from: "2026-07-01",
      valid_to: "2026-07-31",
    };
    const document = new TestDocument();
    vi.stubGlobal("window", document.defaultView);
    vi.stubGlobal("document", document);
    const container = new TestElement("div", document);
    const root = createRoot(container as unknown as Element);

    await act(async () => {
      root.render(
        createElement(HomeOfferCarousel, {
          offers: [selectedOffer],
          statusDateYmd: "2026-07-14",
        }),
      );
    });

    expect(nodeText(container)).toContain("40,00 Kč");
    expect(nodeText(container)).toContain("160,00 Kč / kg");
    expect(nodeText(container)).toContain("Lidl");
    expect(nodeText(container)).toContain("250 g");
    expect(nodeText(container)).toContain("−33 %");
    expect(nodeText(container)).toContain("Platí");
    expect(nodeText(container)).toContain("+ Přidat do seznamu");
    expect(nodeText(container)).toContain("Porovnat obchody");
    expect(nodeText(container)).not.toContain("200,00 Kč / kg");

    act(() => root.unmount());
  });
});
