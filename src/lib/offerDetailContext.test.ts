import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  buildOfferDetailContext,
  hasSameComparablePackage,
  hasSameProductIdentity,
  mapOfferToDetailContextCard,
} from "@/lib/offerDetailContext";
import { selectSameProductOffersForDetail } from "@/lib/fetchSameProductOffersForDetail";

const TODAY = "2026-08-07";

function offer(id: string, overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id,
    store_id: "albert",
    extracted_name: "Banány 1 kg",
    normalized_name: "Banány",
    product_family_key: "banany",
    comparable_group_key: "ovoce|tropicke",
    price_total: 29.9,
    price_standard: 39.9,
    price_with_loyalty_card: null,
    has_loyalty_card_price: false,
    promo_type: "flyer",
    brand: null,
    category: "Ovoce a zelenina",
    pack_qty: 1,
    pack_unit: "kg",
    pack_unit_qty: 1,
    unit_base: "g",
    unit_base_qty: 1000,
    valid_from: "2026-08-01",
    valid_to: "2026-08-31",
    unit_price_value: 29.9,
    unit_price_unit: "CZK/kg",
    review_status: "approved",
    review_reason: null,
    ...overrides,
  };
}

describe("identita a balení stejného produktu", () => {
  it("použije product_family_key a nikdy nepřidá rajčata ani papriku", () => {
    const current = offer("1");
    expect(hasSameProductIdentity(current, offer("2", { store_id: "lidl" }))).toBe(true);
    expect(
      hasSameProductIdentity(
        current,
        offer("3", {
          extracted_name: "Rajčata 1 kg",
          normalized_name: "Rajčata",
          product_family_key: "rajcata",
        }),
      ),
    ).toBe(false);
    expect(
      hasSameProductIdentity(
        current,
        offer("4", {
          extracted_name: "Paprika 1 kg",
          normalized_name: "Paprika",
          product_family_key: "paprika",
        }),
      ),
    ).toBe(false);
  });

  it("považuje 1000 g a 1 kg za stejné balení", () => {
    expect(
      hasSameComparablePackage(
        offer("1"),
        offer("2", {
          extracted_name: "Banány 1000 g",
          pack_unit: "g",
          pack_unit_qty: 1000,
          unit_base: "g",
          unit_base_qty: 1000,
        }),
      ),
    ).toBe(true);
  });

  it("sjednotí historické varianty rodinného klíče a uložené kg", () => {
    const current = offer("1", { product_family_key: "banany-1-kg" });
    const legacy = offer("2", {
      product_family_key: "banany",
      extracted_name: "Banány",
      normalized_name: "banany",
      pack_unit: "1 kg",
      pack_unit_qty: 1,
      unit_base: "kg",
      unit_base_qty: 1,
    });
    expect(hasSameProductIdentity(current, legacy)).toBe(true);
    expect(hasSameComparablePackage(current, legacy)).toBe(true);
    expect(
      hasSameProductIdentity(
        current,
        offer("3", { product_family_key: "banany-1kg" }),
      ),
    ).toBe(true);
  });

  it("nepovažuje opakované pack_qty za počet kusů multipacku", () => {
    expect(
      hasSameComparablePackage(
        offer("1", {
          extracted_name: "Máslo 250 g",
          normalized_name: "maslo 250 g",
          product_family_key: "maslo-250-g",
          pack_qty: 0.25,
          pack_unit: "kg",
          pack_unit_qty: 0.25,
          unit_base: "kg",
          unit_base_qty: 0.25,
        }),
        offer("2", {
          extracted_name: "Máslo 82%",
          normalized_name: "maslo 82%",
          product_family_key: "maslo",
          pack_qty: 250,
          pack_unit: "250 g",
          pack_unit_qty: 250,
          unit_base: "g",
          unit_base_qty: 250,
        }),
      ),
    ).toBe(true);
  });

  it("nespojí kg s kusy ani nabídku bez známého množství", () => {
    const current = offer("1");
    expect(
      hasSameComparablePackage(
        current,
        offer("2", {
          extracted_name: "Banány 1 ks",
          pack_unit: "ks",
          pack_unit_qty: 1,
          unit_base: "ks",
          unit_base_qty: 1,
        }),
      ),
    ).toBe(false);
    expect(
      hasSameComparablePackage(
        current,
        offer("3", {
          extracted_name: "Banány",
          pack_qty: null,
          pack_unit: null,
          pack_unit_qty: null,
          unit_base: null,
          unit_base_qty: null,
        }),
      ),
    ).toBe(false);
  });

  it("fallback bez family key vyžaduje shodný název a kompatibilní kategorii", () => {
    const current = offer("1", { product_family_key: null });
    expect(
      hasSameProductIdentity(current, offer("2", { product_family_key: null })),
    ).toBe(true);
    expect(
      hasSameProductIdentity(
        current,
        offer("3", {
          product_family_key: null,
          extracted_name: "Banánový nektar 1 kg",
          normalized_name: "Banánový nektar",
        }),
      ),
    ).toBe(false);
    expect(
      hasSameProductIdentity(
        current,
        offer("4", { product_family_key: null, category: "Nápoje" }),
      ),
    ).toBe(false);
  });

  it("funguje obecně i pro mléko", () => {
    const milk = offer("10", {
      extracted_name: "Mléko 1 l",
      normalized_name: "Mléko",
      product_family_key: "mleko",
      category: "Mléčné výrobky",
      pack_unit: "l",
      unit_base: "ml",
      unit_base_qty: 1000,
    });
    const milk1000 = offer("11", {
      ...milk,
      id: "11",
      store_id: "lidl",
      extracted_name: "Mléko 1000 ml",
      pack_unit: "ml",
      pack_unit_qty: 1000,
    });
    expect(hasSameProductIdentity(milk, milk1000)).toBe(true);
    expect(hasSameComparablePackage(milk, milk1000)).toBe(true);
  });
});

describe("výběr a prezentace porovnání", () => {
  it("vrátí aktivní banány napříč obchody a zachová dvě nabídky stejného obchodu", () => {
    const current = offer("1");
    const result = selectSameProductOffersForDetail(
      current,
      [
        offer("2", { store_id: "lidl", price_total: 27.9 }),
        offer("3", { store_id: "lidl", price_total: 26.9, promo_type: "sale_price" }),
        offer("4", { store_id: "kaufland", price_total: 28.9 }),
      ],
      TODAY,
    );
    expect(result.map((item) => item.id)).toEqual(["2", "3", "4"]);
  });

  it("odfiltruje expirované, budoucí, blokované a neveřejné nabídky", () => {
    const result = selectSameProductOffersForDetail(
      offer("1"),
      [
        offer("2"),
        offer("3", { valid_to: "2026-08-06" }),
        offer("4", { valid_from: "2026-08-08" }),
        offer("5", { review_status: "review" }),
        offer("6", { price_public_blocked: true }),
        offer("7", { extracted_name: "E2E Banány 1 kg" }),
      ],
      TODAY,
    );
    expect(result.map((item) => item.id)).toEqual(["2"]);
  });

  it("zachová klubovou cenu a promo označení", () => {
    const card = mapOfferToDetailContextCard(
      offer("2", {
        promo_type: "loyalty_card",
        has_loyalty_card_price: true,
        price_with_loyalty_card: 24.9,
      }),
      TODAY,
    );
    expect(card).toMatchObject({
      loyaltyPriceKc: 24.9,
      promoLabel: "Zákaznická karta",
    });
  });

  it("řadí stabilně podle srovnatelné jednotkové ceny a nemaže nabídky dle obchodu", () => {
    const context = buildOfferDetailContext(
      offer("1"),
      [
        offer("12", { store_id: "lidl", price_total: 25 }),
        offer("11", { store_id: "lidl", price_total: 25 }),
        offer("10", { store_id: "penny", price_total: 22 }),
      ],
      TODAY,
    );
    expect(context.comparableOffers.map((item) => item.offerId)).toEqual([
      "10",
      "11",
      "12",
    ]);
  });

  it("vrátí prázdný stav namísto produktů pouze ze stejné kategorie", () => {
    const current = offer("1");
    const context = buildOfferDetailContext(
      current,
      [
        offer("2", {
          normalized_name: "Rajčata",
          product_family_key: "rajcata",
        }),
        offer("3", {
          normalized_name: "Paprika",
          product_family_key: "paprika",
        }),
      ],
      TODAY,
    );
    expect(context.comparableOffers).toEqual([]);
  });
});
