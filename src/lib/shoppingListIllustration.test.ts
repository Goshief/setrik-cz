import { describe, expect, it } from "vitest";
import { shoppingListIllustration } from "./shoppingListIllustration";

describe("shopping list images without a live catalog", () => {
  it("uses bundled product-type illustrations for recognized products", () => {
    expect(shoppingListIllustration("Máslo")).toBe("/product-types/butter.png");
    expect(shoppingListIllustration("Tvrdý sýr")).toBe("/product-types/cheese.png");
  });
  it("uses real local category pictures instead of missing storage links", () => {
    expect(shoppingListIllustration("Banány")).toBe("/category-images/produce.webp");
    expect(shoppingListIllustration("Chléb")).toBe("/category-images/bakery.webp");
    expect(shoppingListIllustration("Mléko")).toBe("/category-images/dairy.webp");
    expect(shoppingListIllustration("Persil")).toBe("/category-images/household.svg");
  });
  it("does not invent an unrelated product photo for unknown items", () => {
    expect(shoppingListIllustration("Unikátní ruční položka")).toBe("/pwa-icon.svg");
  });
});
