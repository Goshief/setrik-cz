import { describe, expect, it } from "vitest";
import type { OfferRow } from "./offerDisplay";
import { mapOfferRowToProductCard } from "./mapOfferToProductCard";

const TODAY = "2026-07-16";

function offer(overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id: "price-test",
    store_id: "lidl",
    extracted_name: "Test produkt",
    normalized_name: "test produkt",
    price_total: null,
    price_standard: null,
    price_after_sale: null,
    price_with_loyalty_card: null,
    has_loyalty_card_price: false,
    promo_type: null,
    brand: null,
    category: "Test",
    valid_from: "2026-07-01",
    valid_to: "2026-07-31",
    unit_price_value: null,
    unit_price_unit: null,
    review_status: "approved",
    review_reason: null,
    ...overrides,
  };
}

describe("mapOfferRowToProductCard price resolution", () => {
  it.each([
    {
      label: "pouze price_total",
      input: { price_total: 100 },
      expected: {
        currentPrice: 100,
        originalPrice: 100,
        referencePrice: undefined,
        hasSale: false,
        hasLoyaltyCard: false,
        status: "wait",
      },
    },
    {
      label: "sale",
      input: { price_total: 120, price_after_sale: 90 },
      expected: {
        currentPrice: 90,
        originalPrice: 120,
        referencePrice: 120,
        hasSale: true,
        discountPercent: 25,
        hasLoyaltyCard: false,
        afterSalePrice: 90,
        status: "buy",
      },
    },
    {
      label: "loyalty",
      input: {
        price_total: 120,
        price_with_loyalty_card: 80,
        has_loyalty_card_price: true,
      },
      expected: {
        currentPrice: 80,
        originalPrice: 120,
        referencePrice: 120,
        hasSale: true,
        hasLoyaltyCard: true,
        loyaltyPrice: 80,
        primaryPriceLabel: "Platíš s kartou",
        status: "buy",
      },
    },
    {
      label: "corrected",
      input: { price_total: 120, price_corrected_total: 95 },
      expected: {
        currentPrice: 95,
        originalPrice: 95,
        referencePrice: undefined,
        hasSale: false,
        hasLoyaltyCard: false,
        status: "wait",
      },
    },
    {
      label: "standardní cena",
      input: { price_standard: 110 },
      expected: {
        currentPrice: 110,
        originalPrice: 110,
        referencePrice: undefined,
        hasSale: false,
        status: "wait",
      },
    },
    {
      label: "referencePrice a savings",
      input: { price_total: 90, price_standard: 120 },
      expected: {
        currentPrice: 90,
        originalPrice: 120,
        referencePrice: 120,
        hasSale: true,
        discountPercent: 25,
        status: "buy",
      },
    },
  ])("mapuje $label pouze z resolveru", ({ input, expected }) => {
    const card = mapOfferRowToProductCard(offer(input), 0, TODAY);
    expect(card).toMatchObject(expected);
  });

  it.each([
    {
      label: "future",
      input: { valid_from: "2026-07-20", valid_to: "2026-07-31" },
      expected: { status: "wait", saleSoon: true },
    },
    {
      label: "expired",
      input: { valid_from: "2026-06-01", valid_to: "2026-06-30" },
      expected: { status: "not-worth", saleSoon: false },
    },
    {
      label: "blocked",
      input: { price_public_blocked: true },
      expected: { status: "not-worth", saleSoon: false },
    },
    {
      label: "critical anomaly",
      input: {
        price_anomaly_flag: true,
        price_anomaly_severity: "critical",
      },
      expected: { status: "not-worth", saleSoon: false },
    },
  ])("respektuje $label stav resolveru", ({ input, expected }) => {
    const card = mapOfferRowToProductCard(
      offer({ price_total: 100, ...input }),
      0,
      TODAY,
    );
    expect(card).toMatchObject({ currentPrice: 100, ...expected });
  });
});
