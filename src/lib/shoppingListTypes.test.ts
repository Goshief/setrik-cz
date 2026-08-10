import { describe, expect, it } from "vitest";
import {
  cleanManualItemLabel,
  makeListKey,
  normalizeManualItemName,
  parseShoppingQuantityInput,
  shoppingEntriesHaveSameIdentity,
} from "./shoppingListTypes";

describe("shopping list identity and validation", () => {
  it.each(["Mléko", " mléko ", "MLÉKO"])(
    "normalizuje velikost a trim: %s",
    (value) => {
      expect(normalizeManualItemName(value)).toBe("mléko");
      expect(makeListKey({ type: "manual", label: value })).toBe("m:mléko");
    },
  );

  it("sjednotí složenou a rozloženou českou diakritiku přes NFC", () => {
    const decomposed = "c\u030Cesnek";
    expect(cleanManualItemLabel(decomposed)).toBe("česnek");
    expect(normalizeManualItemName(decomposed)).toBe(
      normalizeManualItemName("česnek"),
    );
  });

  it("nesloučí různé ruční názvy ani ruční položku s nabídkou", () => {
    expect(
      shoppingEntriesHaveSameIdentity(
        { type: "manual", label: "Jogurt bílý" },
        { type: "manual", label: "Jogurt ovocný" },
      ),
    ).toBe(false);
    expect(
      shoppingEntriesHaveSameIdentity(
        { type: "manual", label: "Banány 1 kg" },
        { type: "product", label: "Banány 1 kg", offerId: "107" },
      ),
    ).toBe(false);
  });

  it("nabídky páruje pouze podle stabilního offerId", () => {
    expect(
      shoppingEntriesHaveSameIdentity(
        { type: "product", label: "Banány", offerId: "107" },
        { type: "product", label: "BANÁNY", offerId: "107" },
      ),
    ).toBe(true);
    expect(
      shoppingEntriesHaveSameIdentity(
        { type: "product", label: "Banány", offerId: "107" },
        { type: "product", label: "Banány", offerId: "307" },
      ),
    ).toBe(false);
  });

  it.each([
    [1, 1],
    ["3", 3],
    [0, null],
    [-1, null],
    ["abc", null],
    [2.5, null],
    ["", null],
  ])("validuje množství %j", (value, expected) => {
    expect(parseShoppingQuantityInput(value)).toBe(expected);
  });
});
