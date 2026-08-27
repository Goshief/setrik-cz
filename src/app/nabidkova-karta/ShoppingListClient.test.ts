import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { ListEntryRow, sumEntryQuantity } from "./ShoppingListClient";

const offer: OfferRow = {
  id: "1",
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
  valid_from: "2020-01-01",
  valid_to: "2099-12-31",
  pack_qty: 0.25,
  pack_unit_qty: 0.25,
  pack_unit: "kg",
};

function entry(quantity: number): ShoppingListEntry {
  return {
    listKey: "p:1",
    type: "product",
    label: "Máslo 250 g",
    offerId: "1",
    quantity,
  };
}

function renderRow(item: ShoppingListEntry, offers: OfferRow[] = [offer]) {
  return renderToStaticMarkup(
    createElement(ListEntryRow, {
      entry: item,
      offers,
      onToggle: vi.fn(),
      onRemove: vi.fn(),
      onIncrement: vi.fn(),
      onDecrement: vi.fn(),
      onSetQuantity: vi.fn(),
      onRename: vi.fn(() => true),
      onMatchPolicyChange: vi.fn(),
    }),
  );
}

describe("ShoppingListClient quantity row", () => {
  it("počítá stejné množství bez ohledu na seskupení", () => {
    expect(sumEntryQuantity([entry(2), { ...entry(3), listKey: "p:2" }])).toBe(5);
  });

  it("vykreslí ovládání plus, minus a odebrání", () => {
    const html = renderRow(entry(2));
    expect(html).toContain('aria-label="Zvýšit množství: Máslo"');
    expect(html).toContain('aria-label="Snížit množství: Máslo"');
    expect(html).toContain('aria-label="Odebrat: Máslo"');
  });

  it("zakáže minus při 1 a zobrazí řádkový součet podle quantity", () => {
    const atOne = renderRow(entry(1));
    expect(atOne).toContain(
      'disabled="" aria-label="Snížit množství: Máslo"',
    );

    const atThree = renderRow(entry(3));
    expect(atThree).toContain("149,7 Kč celkem");
    expect(atThree).toContain("Máslo");
    expect(atThree).toContain("250 g");
    expect(atThree).not.toContain("0.25 0.25 kg");
  });

  it("nabídne bezpečné uživatelské režimy substitucí", () => {
    const html = renderRow(entry(1));
    expect(html).toContain("Jaké alternativy smí Šetřík použít?");
    expect(html).toContain("Pouze přesně tento produkt");
    expect(html).toContain("Stejný produkt v jiném obchodě");
    expect(html).toContain("Povolit bezpečnou alternativu");
    expect(html).toContain("Může být jiná značka");
    expect(html).toContain("Může být jiné balení");
    expect(html).toMatch(
      /<input[^>]*(?:checked=""[^>]*value="comparable"|value="comparable"[^>]*checked="")/,
    );
  });

  it("v řádku používá sale cenu, ne nižší loyalty cenu", () => {
    const html = renderRow(entry(3), [
      {
        ...offer,
        price_after_sale: 45,
        price_with_loyalty_card: 30,
        has_loyalty_card_price: true,
      },
    ]);
    expect(html).toContain("45 Kč / ks");
    expect(html).toContain("135 Kč celkem");
    expect(html).not.toContain("30 Kč / ks");
  });
});
