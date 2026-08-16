import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  aggregateProductSavingsKc,
  bestPayableOfferKc,
  referenceBeforeBestPayKc,
  savingsVersusReferenceKc,
} from "./shoppingListOfferBestPrice";
import { mapOfferRowToProductCard } from "./mapOfferToProductCard";

const TODAY = "2026-07-16";

function row(partial: Partial<OfferRow> & Pick<OfferRow, "id" | "price_total">): OfferRow {
  return {
    store_id: null,
    extracted_name: "Test",
    normalized_name: "test",
    brand: null,
    category: null,
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
    valid_from: "2026-07-01",
    valid_to: "2026-07-31",
    ...partial,
  };
}

describe("shopping offer price", () => {
  it("použije nepodmíněnou sale cenu a tiše nezapočítá nižší loyalty cenu", () => {
    const offer = row({
      id: "loyalty",
      price_total: 100,
      price_after_sale: 90,
      price_with_loyalty_card: 70,
      has_loyalty_card_price: true,
    });

    expect(bestPayableOfferKc(offer, TODAY)).toBe(90);
    expect(referenceBeforeBestPayKc(offer, 90, TODAY)).toBe(100);
    expect(savingsVersusReferenceKc(offer, TODAY)).toBe(10);
  });

  it("má pro řádek bez loyalty varianty stejnou cenu jako produktová karta", () => {
    const offer = row({
      id: "parity",
      price_total: 100,
      price_after_sale: 80,
    });
    const card = mapOfferRowToProductCard(offer, 0, TODAY);

    expect(bestPayableOfferKc(offer, TODAY)).toBe(80);
    expect(card.currentPrice).toBe(80);
    expect(card.hasLoyaltyCard).toBe(false);
  });

  it("použije corrected cenu", () => {
    const offer = row({
      id: "corrected",
      price_total: 100,
      price_corrected_total: 85,
    });
    expect(bestPayableOfferKc(offer, TODAY)).toBe(85);
  });

  it.each([
    ["blocked", { price_public_blocked: true }],
    ["future", { valid_from: "2026-07-20", valid_to: "2026-07-31" }],
    ["expired", { valid_from: "2026-06-01", valid_to: "2026-06-30" }],
    ["null", { price_total: null }],
  ])("bezpečně přeskočí %s cenu", (_label, overrides) => {
    const offer = row({ id: String(_label), price_total: 100, ...overrides });
    expect(bestPayableOfferKc(offer, TODAY)).toBeNull();
    expect(savingsVersusReferenceKc(offer, TODAY)).toBe(0);
  });
});

describe("aggregateProductSavingsKc", () => {
  it("nespojí cenu a referenci ze dvou různých řádků", () => {
    const offers: OfferRow[] = [
      row({
        id: "1",
        store_id: "a",
        normalized_name: "mlijko 1l",
        price_total: 100,
        price_standard: 120,
      }),
      row({
        id: "2",
        store_id: "b",
        normalized_name: "mlijko 1l",
        price_total: 50,
        price_standard: null,
      }),
    ];
    const minPay = Math.min(
      bestPayableOfferKc(offers[0]!, TODAY)!,
      bestPayableOfferKc(offers[1]!, TODAY)!,
    );
    const ref0 = referenceBeforeBestPayKc(offers[0]!, bestPayableOfferKc(offers[0]!, TODAY)!, TODAY);
    const ref1 = referenceBeforeBestPayKc(offers[1]!, bestPayableOfferKc(offers[1]!, TODAY)!, TODAY);
    expect(minPay).toBe(50);
    expect(ref0).toBe(120);
    expect(ref1).toBeNull();
    expect(aggregateProductSavingsKc(offers, TODAY)).toBe(20);
  });

  it("nepoužije regálovou cenu jako referenci, když ji referenceBeforeBestPayKc odmítne", () => {
    const offers: OfferRow[] = [
      row({
        id: "1",
        normalized_name: "x",
        price_total: 40,
        price_standard: null,
      }),
    ];
    expect(savingsVersusReferenceKc(offers[0]!, TODAY)).toBe(0);
    expect(aggregateProductSavingsKc(offers, TODAY)).toBe(0);
  });

  it("zahrne řádek i po 100. pozici — dříve slice(0,100) vynechal vysoké úspory v patě výběru", () => {
    const fillers = Array.from({ length: 100 }, (_, i) =>
      row({
        id: String(i + 1),
        normalized_name: `uniq${i}`,
        price_total: 10,
        price_standard: null,
      }),
    );
    const tail = row({
      id: "101",
      normalized_name: "tail saving",
      price_total: 40,
      price_standard: 100,
    });
    const all = [...fillers, tail];
    expect(aggregateProductSavingsKc(fillers, TODAY)).toBe(0);
    expect(aggregateProductSavingsKc(all, TODAY)).toBe(60);
    expect(aggregateProductSavingsKc(all.slice(0, 100), TODAY)).toBe(0);
  });
});
