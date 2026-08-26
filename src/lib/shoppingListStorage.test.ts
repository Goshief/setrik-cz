import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getShoppingListFromStorage,
  mergeShoppingEntriesPreferLocal,
  SHOPPING_LIST_STORAGE_KEY,
} from "./shoppingListStorage";
import type { ShoppingListEntry } from "./shoppingListTypes";

describe("shopping list LocalStorage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["chybějící", undefined, 1],
    ["nula", 0, 1],
    ["záporné", -2, 1],
    ["desetinné", 3.8, 1],
    ["nečíselné", "tři", 1],
    ["NaN", Number.NaN, 1],
  ])("normalizuje quantity: %s", (_label, quantity, expected) => {
    const persisted = {
      listKey: "p:1",
      type: "product",
      label: "Máslo",
      offerId: "1",
      ...(quantity === undefined ? {} : { quantity }),
    };
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) =>
          key === SHOPPING_LIST_STORAGE_KEY ? JSON.stringify([persisted]) : null,
      },
    });

    expect(getShoppingListFromStorage()[0]?.quantity).toBe(expected);
  });

  it("normalizuje neplatné nebo nebezpečné substituční preference", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () =>
          JSON.stringify([
            {
              listKey: "p:1",
              type: "product",
              label: "Máslo",
              offerId: "1",
              quantity: 1,
              matchMode: "comparable",
              allowDifferentBrand: true,
              allowDifferentPackage: true,
            },
          ]),
      },
    });

    expect(getShoppingListFromStorage()[0]).toMatchObject({
      matchMode: "comparable",
      allowDifferentBrand: false,
      allowDifferentPackage: false,
    });
  });

  it("při merge zachová lokální quantity pro shodný listKey", () => {
    const base: Omit<ShoppingListEntry, "quantity"> = {
      listKey: "p:1",
      type: "product",
      label: "Máslo",
      offerId: "1",
    };

    expect(
      mergeShoppingEntriesPreferLocal(
        [{ ...base, quantity: 1 }],
        [{ ...base, quantity: 4 }],
      ),
    ).toEqual([{ ...base, quantity: 4 }]);
  });

  it("sloučí ruční položky podle normalizovaného českého názvu", () => {
    expect(
      mergeShoppingEntriesPreferLocal(
        [
          {
            listKey: "m:mléko",
            type: "manual",
            label: "Mléko",
            quantity: 1,
          },
        ],
        [
          {
            listKey: "m:mléko",
            type: "manual",
            label: " MLÉKO ",
            quantity: 3,
          },
        ],
      ),
    ).toEqual([
      {
        listKey: "m:mléko",
        type: "manual",
        label: " MLÉKO ",
        quantity: 3,
      },
    ]);
  });
});
