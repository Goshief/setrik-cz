import { describe, expect, it } from "vitest";
import type { OfferRow } from "./offerDisplay";
import {
  getOffersForShoppingEntry,
  groupLabelCategory,
  groupLabelStore,
} from "./shoppingListResolveOffers";
import type { ShoppingListEntry } from "./shoppingListTypes";

const offers: OfferRow[] = [
  {
    id: "107",
    store_id: "kaufland",
    extracted_name: "Banány",
    normalized_name: "banany",
    price_total: 29.9,
    brand: null,
    category: "Ovoce",
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
  },
  {
    id: "307",
    store_id: "lidl",
    extracted_name: "Banány",
    normalized_name: "banany",
    price_total: 27.9,
    brand: null,
    category: "Akční ovoce",
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
  },
];

describe("shopping-list grouping", () => {
  it("každou nabídku zařadí podle jejího offerId, kategorie a obchodu", () => {
    const entry: ShoppingListEntry = {
      listKey: "p:107",
      type: "product",
      label: "Banány",
      offerId: "107",
      quantity: 1,
    };
    expect(getOffersForShoppingEntry(entry, offers).map((item) => item.id)).toEqual([
      "107",
    ]);
    expect(groupLabelCategory(entry, offers)).toBe("Ovoce");
    expect(groupLabelStore(entry, offers)).toBe("Kaufland");
  });

  it("ruční položku bez shody drží v jedné vlastní kategorii a bez obchodu", () => {
    const entry: ShoppingListEntry = {
      listKey: "m:česnek",
      type: "manual",
      label: "Česnek",
      category: "Zelenina",
      quantity: 1,
    };
    expect(getOffersForShoppingEntry(entry, offers)).toEqual([]);
    expect(groupLabelCategory(entry, offers)).toBe("Zelenina");
    expect(groupLabelStore(entry, offers)).toBe("Bez obchodu");
  });

  it("ruční položku bezpečně obohatí o živé nabídky podle názvu", () => {
    const entry: ShoppingListEntry = {
      listKey: "m:banány",
      type: "manual",
      label: "Banány",
      category: "Ovoce",
      quantity: 1,
    };
    expect(getOffersForShoppingEntry(entry, offers).map((item) => item.id)).toEqual([
      "107",
      "307",
    ]);
  });
});
