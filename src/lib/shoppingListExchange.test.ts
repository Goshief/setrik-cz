import { describe, expect, it } from "vitest";
import type { OfferRow } from "./offerDisplay";
import {
  decodeSharedShoppingList,
  encodeSharedShoppingList,
  shoppingListCsv,
} from "./shoppingListExchange";
import type { ShoppingListEntry } from "./shoppingListTypes";

const entries: ShoppingListEntry[] = [
  {
    listKey: "m:česnek",
    type: "manual",
    label: "Česnek",
    quantity: 3,
    category: "Zelenina",
  },
  {
    listKey: "p:107:kaufland:banány",
    type: "product",
    label: "Banány",
    quantity: 1,
    offerId: "107",
    storeId: "kaufland",
  },
];

const offer: OfferRow = {
  id: "107",
  store_id: "kaufland",
  extracted_name: "Banány 1 kg",
  normalized_name: "banany 1 kg",
  price_total: 31.9,
  brand: null,
  category: "Ovoce",
  valid_from: "2026-07-01",
  valid_to: "2026-07-31",
  unit_price_value: 31.9,
  unit_price_unit: "CZK/kg",
  review_status: "published",
  review_reason: null,
};

describe("shopping list exchange", () => {
  it("sdílí pouze veřejná pole a obnoví české znaky", () => {
    const encoded = encodeSharedShoppingList(entries);
    const decoded = decodeSharedShoppingList(encoded);
    expect(decoded).toEqual([
      entries[0],
      {
        ...entries[1],
        listKey: "p:107",
      },
    ]);
    expect(JSON.stringify(decoded)).not.toContain("user_id");
    expect(JSON.stringify(decoded)).not.toContain("list_key");
  });

  it("bezpečně odmítne poškozený nebo příliš dlouhý sdílený odkaz", () => {
    expect(decodeSharedShoppingList("%%%neni-base64%%%")) .toEqual([]);
    expect(decodeSharedShoppingList("x".repeat(12_001))).toEqual([]);
    expect(decodeSharedShoppingList(null)).toEqual([]);
  });

  it("nepřijme payload s neznámou verzí", () => {
    const encoded = encodeSharedShoppingList(entries);
    const decodedText = atob(encoded.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (encoded.length % 4)) % 4));
    const parsed = JSON.parse(new TextDecoder().decode(Uint8Array.from(decodedText, (char) => char.charCodeAt(0))));
    parsed.v = 999;
    const raw = new TextEncoder().encode(JSON.stringify(parsed));
    let binary = "";
    for (const byte of raw) binary += String.fromCharCode(byte);
    const unknownVersion = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    expect(decodeSharedShoppingList(unknownVersion)).toEqual([]);
  });

  it("exportuje UTF-8 CSV s českými znaky, množstvím a detailem", () => {
    const csv = shoppingListCsv(entries, [offer], "2026-07-29");
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Česnek";"3";"Zelenina"');
    expect(csv).toContain('"Banány";"1";"Ovoce";"Kaufland";"31.9";"107"');
    expect(csv).toContain("/nabidky/banany-kaufland-107");
  });
});
