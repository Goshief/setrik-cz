import { describe, expect, it } from "vitest";
import { parseShoppingAssistantLiveQuery } from "./shoppingAssistant";

describe("shopping assistant live query", () => {
  it("pozná nejlevnější produkt", () => {
    expect(parseShoppingAssistantLiveQuery("Najdi nejlevnější mléko")).toEqual({
      search: "mléko",
      maxPrice: null,
      sort: "price",
    });
  });

  it("vytáhne cenový limit", () => {
    expect(parseShoppingAssistantLiveQuery("Najdi máslo do 50 Kč")).toEqual({
      search: "máslo",
      maxPrice: 50,
      sort: "price",
    });
  });

  it("pozná požadavek na jednotkovou cenu a nepošle pomocná slova do hledání", () => {
    expect(parseShoppingAssistantLiveQuery("Najdi nejlevnější rýži za kg")).toEqual({
      search: "rýži",
      maxPrice: null,
      sort: "unit_price",
    });
  });

  it("FAQ neposílá do databázového hledání", () => {
    expect(parseShoppingAssistantLiveQuery("Jak funguje hlídač ceny?")).toBeNull();
  });

  it("plán nákupu zůstane lokální funkcí", () => {
    expect(
      parseShoppingAssistantLiveQuery("Nejlevnější obchod pro nákupní seznam"),
    ).toBeNull();
  });
});
