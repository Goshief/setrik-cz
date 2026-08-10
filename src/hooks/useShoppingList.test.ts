import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ShoppingListProvider,
  useShoppingList,
} from "./useShoppingList";

vi.mock("@/lib/supabaseClient", () => ({
  isSupabaseConfigured: () => false,
}));

type ShoppingListValue = ReturnType<typeof useShoppingList>;

function createTestContainer(): Element {
  const documentStub: Record<string, unknown> = {
    nodeType: 9,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    activeElement: null,
    documentElement: { namespaceURI: "http://www.w3.org/1999/xhtml" },
  };
  documentStub.defaultView = {
    document: documentStub,
    HTMLIFrameElement: class HTMLIFrameElement {},
  };

  return {
    nodeType: 1,
    nodeName: "DIV",
    tagName: "DIV",
    namespaceURI: "http://www.w3.org/1999/xhtml",
    ownerDocument: documentStub,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  } as unknown as Element;
}

describe("ShoppingListProvider", () => {
  const stored = new Map<string, string>();
  const localStorage = {
    getItem: vi.fn((key: string) => stored.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => stored.set(key, value)),
    removeItem: vi.fn((key: string) => stored.delete(key)),
    clear: vi.fn(() => stored.clear()),
    key: vi.fn(() => null),
    get length() {
      return stored.size;
    },
  };
  const windowStub = {
    localStorage,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };

  beforeEach(() => {
    stored.clear();
    vi.clearAllMocks();
    vi.stubGlobal("window", windowStub);
    vi.stubGlobal("localStorage", localStorage);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sdílí jednu instanci stavu mezi dvěma komponentami", async () => {
    let first: ShoppingListValue | null = null;
    let second: ShoppingListValue | null = null;
    let firstRenders = 0;
    let secondRenders = 0;

    function FirstConsumer() {
      first = useShoppingList();
      firstRenders++;
      return null;
    }

    function SecondConsumer() {
      second = useShoppingList();
      secondRenders++;
      return null;
    }

    const root = createRoot(createTestContainer());
    await act(async () => {
      root.render(
        createElement(
          ShoppingListProvider,
          null,
          createElement(FirstConsumer),
          createElement(SecondConsumer),
        ),
      );
    });

    expect(localStorage.getItem).toHaveBeenCalledTimes(1);
    expect(first).toBe(second);
    const firstRendersBeforeAdd = firstRenders;
    const secondRendersBeforeAdd = secondRenders;

    act(() => {
      first!.addEntry({ type: "product", label: "Mléko", offerId: "101" });
    });

    expect(first!.entries).toHaveLength(1);
    expect(first!.entries[0]?.quantity).toBe(1);
    expect(second!.entries).toHaveLength(1);
    expect(first!.entries).toBe(second!.entries);
    expect(firstRenders).toBe(firstRendersBeforeAdd + 1);
    expect(secondRenders).toBe(secondRendersBeforeAdd + 1);
    expect(localStorage.setItem).toHaveBeenCalledTimes(1);

    act(() => first!.incrementQuantity(first!.entries[0]!.listKey));
    expect(first!.entries[0]?.quantity).toBe(2);
    expect(second!.entries[0]?.quantity).toBe(2);
    expect(first!.totalQuantity).toBe(2);
    expect(JSON.parse(stored.get("setrik_shopping_list_v1")!)[0].quantity).toBe(2);

    act(() => second!.incrementQuantity(second!.entries[0]!.listKey));
    expect(first!.entries).toHaveLength(1);
    expect(first!.entries[0]?.quantity).toBe(3);
    expect(second!.entries[0]?.quantity).toBe(3);
    expect(first!.totalQuantity).toBe(3);
    expect(JSON.parse(stored.get("setrik_shopping_list_v1")!)[0].quantity).toBe(3);

    act(() => first!.decrementQuantity(first!.entries[0]!.listKey));
    expect(first!.entries[0]?.quantity).toBe(2);
    expect(second!.entries[0]?.quantity).toBe(2);
    expect(first!.totalQuantity).toBe(2);
    expect(JSON.parse(stored.get("setrik_shopping_list_v1")!)[0].quantity).toBe(2);

    act(() => root.unmount());
  });

  it("ignoruje historické neproduktové položky z LocalStorage", async () => {
    stored.set(
      "setrik_shopping_list_v1",
      JSON.stringify([
        {
          listKey: "c:mlecne",
          type: "category",
          label: "Kategorie: Mléčné",
          category: "Mléčné",
        },
        {
          listKey: "p:101",
          type: "product",
          label: "Mléko",
          offerId: "101",
        },
      ]),
    );
    const observeShoppingList = vi.fn<(value: ShoppingListValue) => void>();

    function Consumer() {
      observeShoppingList(useShoppingList());
      return null;
    }

    const root = createRoot(createTestContainer());
    await act(async () => {
      root.render(
        createElement(
          ShoppingListProvider,
          null,
          createElement(Consumer),
        ),
      );
    });

    const shoppingList = observeShoppingList.mock.lastCall?.[0];
    expect(shoppingList?.entries).toEqual([
      {
        listKey: "p:101",
        type: "product",
        label: "Mléko",
        offerId: "101",
        quantity: 1,
      },
    ]);

    act(() => root.unmount());
  });

  it("mění quantity, drží minimum 1 a obnoví ji po remountu", async () => {
    const observeShoppingList = vi.fn<(value: ShoppingListValue) => void>();
    const current = () => observeShoppingList.mock.lastCall![0];

    function Consumer() {
      observeShoppingList(useShoppingList());
      return null;
    }

    const firstRoot = createRoot(createTestContainer());
    await act(async () => {
      firstRoot.render(
        createElement(
          ShoppingListProvider,
          null,
          createElement(Consumer),
        ),
      );
    });

    act(() =>
      current().addEntry({
        type: "product",
        label: "Máslo",
        offerId: "201",
      }),
    );
    const key = current().entries[0]!.listKey;
    expect(current().entries[0]!.quantity).toBe(1);

    act(() => current().decrementQuantity(key));
    expect(current().entries[0]!.quantity).toBe(1);

    act(() => current().incrementQuantity(key));
    expect(current().entries[0]!.quantity).toBe(2);

    act(() => current().decrementQuantity(key));
    expect(current().entries[0]!.quantity).toBe(1);

    act(() => current().setQuantity(key, 4.9));
    expect(current().entries[0]!.quantity).toBe(1);

    act(() => current().setQuantity(key, Number.NaN));
    expect(current().entries[0]!.quantity).toBe(1);

    act(() => current().setQuantity(key, 3));
    act(() => firstRoot.unmount());

    observeShoppingList.mockClear();
    const secondRoot = createRoot(createTestContainer());
    await act(async () => {
      secondRoot.render(
        createElement(
          ShoppingListProvider,
          null,
          createElement(Consumer),
        ),
      );
    });

    expect(current().entries[0]!.quantity).toBe(3);
    act(() => secondRoot.unmount());
  });

  it("opakované addProductFromOffer je idempotentní a nezvýší quantity", async () => {
    const observeShoppingList = vi.fn<(value: ShoppingListValue) => void>();
    const current = () => observeShoppingList.mock.lastCall![0];

    function Consumer() {
      observeShoppingList(useShoppingList());
      return null;
    }

    const root = createRoot(createTestContainer());
    await act(async () => {
      root.render(
        createElement(
          ShoppingListProvider,
          null,
          createElement(Consumer),
        ),
      );
    });

    const offer = {
      id: "301",
      store_id: "lidl",
      extracted_name: "Máslo 250 g",
      normalized_name: "maslo 250 g",
      price_total: 49.9,
      brand: null,
      category: "Mléčné",
      unit_price_value: null,
      unit_price_unit: null,
      review_status: null,
      review_reason: null,
    };

    act(() => {
      current().addProductFromOffer(offer);
      current().addProductFromOffer(offer);
    });

    expect(current().entries).toHaveLength(1);
    expect(current().entries[0]!.quantity).toBe(1);

    act(() => {
      current().addProductFromOffer({
        ...offer,
        id: "302",
        store_id: "kaufland",
      });
    });
    expect(current().entries).toHaveLength(2);
    expect(current().entries.map((entry) => entry.offerId)).toEqual([
      "301",
      "302",
    ]);
    act(() => root.unmount());
  });

  it("selže s jasnou chybou mimo provider", () => {
    function ConsumerWithoutProvider() {
      useShoppingList();
      return null;
    }

    expect(() => {
      renderToStaticMarkup(createElement(ConsumerWithoutProvider));
    }).toThrow("useShoppingList musí být použit uvnitř ShoppingListProvider");
  });
});
