import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShoppingListProvider, useShoppingList } from "./useShoppingList";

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

describe("shopping-list manual integration", () => {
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

  beforeEach(() => {
    stored.clear();
    vi.stubGlobal("window", {
      localStorage,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal("localStorage", localStorage);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  });

  afterEach(() => vi.unstubAllGlobals());

  async function mount(observe: (value: ShoppingListValue) => void) {
    function Consumer() {
      observe(useShoppingList());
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
    return root;
  }

  it("projde přidání, editaci, množství, odstranění, undo a reload", async () => {
    let current: ShoppingListValue | null = null;
    const firstRoot = await mount((value) => {
      current = value;
    });
    const list = () => current!;

    act(() => {
      expect(list().addManualEntry("  Mléko  ", "Mléčné")).toBe(true);
      expect(list().addManualEntry("mléko")).toBe(true);
      expect(list().addManualEntry("MLÉKO")).toBe(true);
    });
    expect(list().entries).toHaveLength(1);
    expect(list().entries[0]).toMatchObject({
      listKey: "m:mléko",
      label: "Mléko",
      quantity: 1,
      category: "Mléčné",
    });

    const originalKey = list().entries[0]!.listKey;
    act(() => list().setQuantity(originalKey, 3));
    act(() => list().setQuantity(originalKey, 0));
    act(() => list().setQuantity(originalKey, -2));
    act(() => list().setQuantity(originalKey, Number.NaN));
    expect(list().entries[0]?.quantity).toBe(3);

    act(() => {
      expect(list().renameManualEntry(originalKey, "Mléko polotučné")).toBe(true);
    });
    const removed = list().entries[0]!;
    expect(removed).toMatchObject({
      listKey: "m:mléko polotučné",
      label: "Mléko polotučné",
      quantity: 3,
    });

    act(() => list().removeEntry(removed.listKey));
    expect(list().entries).toHaveLength(0);
    act(() => list().restoreEntry(removed));
    expect(list().entries).toEqual([removed]);

    act(() => firstRoot.unmount());
    current = null;
    const secondRoot = await mount((value) => {
      current = value;
    });
    expect(list().entries).toEqual([removed]);
    act(() => secondRoot.unmount());
  });

  it("nesloučí ruční název s nabídkou ani dvě různá offerId", async () => {
    let current: ShoppingListValue | null = null;
    const root = await mount((value) => {
      current = value;
    });
    const list = () => current!;
    const offer107 = {
      id: "107",
      store_id: "kaufland",
      extracted_name: "Banány 1 kg",
      normalized_name: "banany 1 kg",
      price_total: 31.9,
      brand: null,
      category: "Ovoce",
      pack_qty: 1,
      pack_unit: "kg",
      pack_unit_qty: 1,
      valid_from: "2026-05-08",
      valid_to: "2026-07-31",
      unit_price_value: 31.9,
      unit_price_unit: "CZK/kg",
      review_status: null,
      review_reason: null,
    };
    const offer307 = {
      ...offer107,
      id: "307",
      store_id: "albert",
      price_total: 30.9,
      unit_price_value: 30.9,
    };

    act(() => {
      list().addManualEntry("Banány");
      list().addProductFromOffer(offer107);
      list().addProductFromOffer(offer107);
      list().addProductFromOffer(offer307);
      list().addProductFromOffer(offer307);
    });

    expect(list().entries.map((item) => item.offerId ?? "manual")).toEqual([
      "manual",
      "107",
      "307",
    ]);
    expect(
      list().entries.find((item) => item.offerId === "107")?.quantity,
    ).toBe(1);
    expect(list().entries.find((item) => item.offerId === "107")).toMatchObject({
      type: "product",
      label: "Banány",
      offerId: "107",
      storeId: "kaufland",
      storeName: "Kaufland",
      nameHint: "Banány",
      category: "Ovoce",
      price: 31.9,
      detailPath: "/nabidky/banany-1-kg-kaufland-107",
      quantity: 1,
    });
    expect(list().entries.find((item) => item.offerId === "307")).toMatchObject({
      type: "product",
      label: "Banány",
      offerId: "307",
      storeId: "albert",
      storeName: "Albert",
      category: "Ovoce",
      price: 30.9,
      detailPath: "/nabidky/banany-1-kg-albert-307",
      quantity: 1,
    });

    const beforeReload = list().entries;
    act(() => root.unmount());
    current = null;
    const reloadedRoot = await mount((value) => {
      current = value;
    });
    expect(list().entries).toEqual(beforeReload);
    act(() => reloadedRoot.unmount());
  });
});
