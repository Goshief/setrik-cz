import { describe, expect, it } from "vitest";
import {
  OFFER_PRICE_CONTEXT_POLICIES,
  resolveDisplayPriceModel,
  resolveOfferPrice,
  type OfferPriceInput,
} from "./priceModel";
import type { OfferRow } from "@/lib/offerDisplay";

function row(partial: Partial<OfferRow> & Pick<OfferRow, "id">): OfferRow {
  return {
    store_id: "albert",
    extracted_name: "Test",
    normalized_name: null,
    price_total: "100",
    price_standard: null,
    price_after_sale: null,
    price_with_loyalty_card: null,
    has_loyalty_card_price: false,
    promo_type: "flyer",
    brand: null,
    category: "Test",
    unit_price_value: "0",
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
    ...partial,
  };
}

describe("resolveDisplayPriceModel", () => {
  it("inferuje referenci z price_total vs nižší price_after_sale když chybí price_standard", () => {
    const m = resolveDisplayPriceModel(
      row({
        id: "1",
        price_total: "100",
        price_standard: null,
        price_after_sale: "85",
      }),
    );
    expect(m.finalDisplayPrice).toBe(85);
    expect(m.referenceStandard).toBe(100);
  });

  it("ponechá price_total jako hlavní cenu když je price_after_sale stejné", () => {
    const m = resolveDisplayPriceModel(
      row({
        id: "2",
        price_total: "94.67",
        price_standard: "107.01",
        price_after_sale: "94.67",
      }),
    );
    expect(m.finalDisplayPrice).toBe(94.67);
    expect(m.referenceStandard).toBe(107.01);
  });

  it("exponuje kompatibilní aliasy pro admin/BOD32 pipeline", () => {
    const m = resolveDisplayPriceModel(
      row({
        id: "406",
        price_total: "52.9",
        price_standard: "72.9",
        price_after_sale: "52.9",
        price_with_loyalty_card: "49.2",
        has_loyalty_card_price: true,
      }),
    );
    expect(m.effectivePrice).toBe(52.9);
    expect(m.priceBefore).toBe(72.9);
    expect(m.priceWithCard).toBe(49.2);
    expect(m.hasCardPrice).toBe(true);
    expect(m.discountPercent).toBeGreaterThan(0);
  });
});

const TODAY = "2026-07-16";

function activePriceInput(
  partial: OfferPriceInput = {},
): OfferPriceInput {
  return {
    valid_from: "2026-07-01",
    valid_to: "2026-07-31",
    ...partial,
  };
}

describe("resolveOfferPrice", () => {
  it.each([
    {
      label: "pouze price_total",
      input: { price_total: 100 },
      price: 100,
      role: "total",
      source: "price_total",
      reference: null,
      savings: null,
      loyalty: false,
    },
    {
      label: "standard + sale",
      input: { price_standard: 120, price_after_sale: 90 },
      price: 90,
      role: "sale",
      source: "price_after_sale",
      reference: 120,
      savings: 30,
      loyalty: false,
    },
    {
      label: "standard + loyalty",
      input: {
        price_standard: 120,
        price_with_loyalty_card: 80,
        has_loyalty_card_price: true,
      },
      price: 80,
      role: "loyalty",
      source: "price_with_loyalty_card",
      reference: 120,
      savings: 40,
      loyalty: true,
    },
    {
      label: "sale + loyalty",
      input: {
        price_total: 120,
        price_after_sale: 100,
        price_with_loyalty_card: 90,
        has_loyalty_card_price: true,
      },
      price: 90,
      role: "loyalty",
      source: "price_with_loyalty_card",
      reference: 100,
      savings: 10,
      loyalty: true,
    },
    {
      label: "corrected + price_total",
      input: { price_corrected_total: 95, price_total: 120 },
      price: 95,
      role: "corrected",
      source: "price_corrected_total",
      reference: null,
      savings: null,
      loyalty: false,
    },
    {
      label: "všechny cenové role",
      input: {
        price_standard: 150,
        price_total: 130,
        price_corrected_total: 120,
        price_after_sale: 110,
        price_with_loyalty_card: 100,
        has_loyalty_card_price: true,
      },
      price: 100,
      role: "loyalty",
      source: "price_with_loyalty_card",
      reference: 150,
      savings: 50,
      loyalty: true,
    },
  ] as const)(
    "$label",
    ({ input, price, role, source, reference, savings, loyalty }) => {
      const result = resolveOfferPrice(activePriceInput(input), "display", TODAY);
      expect(result).toMatchObject({
        effectivePrice: price,
        effectivePriceRole: role,
        sourceField: source,
        referencePrice: reference,
        savingsAmount: savings,
        requiresLoyaltyCard: loyalty,
        validityState: "active",
        isPubliclyUsable: true,
        blockedReasons: [],
      });
    },
  );

  it("nevybere loyalty cenu vyšší než nepodmíněnou cenu", () => {
    const result = resolveOfferPrice(
      activePriceInput({
        price_total: 100,
        price_with_loyalty_card: 110,
        has_loyalty_card_price: true,
      }),
      "shopping",
      TODAY,
    );
    expect(result).toMatchObject({
      effectivePrice: 100,
      effectivePriceRole: "total",
      requiresLoyaltyCard: false,
      sourceField: "price_total",
    });
  });

  it("shopping nepoužije potvrzenou loyalty cenu nižší než nepodmíněná cena", () => {
    const result = resolveOfferPrice(
      activePriceInput({
        price_total: 100,
        price_with_loyalty_card: 80,
        has_loyalty_card_price: "true",
      }),
      "shopping",
      TODAY,
    );
    expect(result).toMatchObject({
      effectivePrice: 100,
      effectivePriceRole: "total",
      requiresLoyaltyCard: false,
      sourceField: "price_total",
    });
  });

  it("comparison nepoužije loyalty cenu ani pro výpočet úspory", () => {
    const result = resolveOfferPrice(
      activePriceInput({
        price_total: 100,
        price_after_sale: 90,
        price_with_loyalty_card: 70,
        has_loyalty_card_price: true,
      }),
      "comparison",
      TODAY,
    );
    expect(result).toMatchObject({
      effectivePrice: 90,
      effectivePriceRole: "sale",
      referencePrice: 100,
      savingsAmount: 10,
      requiresLoyaltyCard: false,
    });
  });

  it("nepoužije loyalty cenu bez potvrzené podmínky", () => {
    const result = resolveOfferPrice(
      activePriceInput({
        price_total: 100,
        price_with_loyalty_card: 80,
        has_loyalty_card_price: false,
      }),
      "display",
      TODAY,
    );
    expect(result.effectivePriceRole).toBe("total");
    expect(result.requiresLoyaltyCard).toBe(false);
  });

  it("nepoužije referenci nižší než effectivePrice", () => {
    const result = resolveOfferPrice(
      activePriceInput({ price_total: 100, price_standard: 90 }),
      "comparison",
      TODAY,
    );
    expect(result.referencePrice).toBeNull();
    expect(result.savingsAmount).toBeNull();
  });

  it.each([
    ["nula", 0],
    ["záporná", -10],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
  ])("ignoruje neplatnou cenu: %s", (_label, invalidPrice) => {
    const result = resolveOfferPrice(
      activePriceInput({ price_total: invalidPrice }),
      "display",
      TODAY,
    );
    expect(result).toMatchObject({
      effectivePrice: null,
      effectivePriceRole: "none",
      sourceField: null,
      referencePrice: null,
      savingsAmount: null,
      isPubliclyUsable: false,
    });
    expect(result.blockedReasons).toContain("no_valid_price");
  });

  it("vrátí none, pokud není žádná platná cena", () => {
    const result = resolveOfferPrice(activePriceInput(), "display", TODAY);
    expect(result).toMatchObject({
      effectivePrice: null,
      effectivePriceRole: "none",
      sourceField: null,
      requiresLoyaltyCard: false,
    });
  });

  it("price_public_blocked označí cenu jako veřejně nepoužitelnou", () => {
    const result = resolveOfferPrice(
      activePriceInput({ price_total: 100, price_public_blocked: true }),
      "display",
      TODAY,
    );
    expect(result.effectivePrice).toBe(100);
    expect(result.isPubliclyUsable).toBe(false);
    expect(result.blockedReasons).toContain("price_public_blocked");
  });

  it("kritická anomálie označí cenu jako veřejně nepoužitelnou", () => {
    const result = resolveOfferPrice(
      activePriceInput({
        price_total: 100,
        price_anomaly_flag: true,
        price_anomaly_severity: "critical",
      }),
      "display",
      TODAY,
    );
    expect(result.isPubliclyUsable).toBe(false);
    expect(result.blockedReasons).toContain("critical_price_anomaly");
  });

  it.each([
    {
      label: "aktivní nabídka",
      dates: { valid_from: "2026-07-01", valid_to: "2026-07-31" },
      state: "active",
      usable: true,
    },
    {
      label: "budoucí nabídka",
      dates: { valid_from: "2026-07-20", valid_to: "2026-07-31" },
      state: "future",
      usable: true,
    },
    {
      label: "expirovaná nabídka",
      dates: { valid_from: "2026-06-01", valid_to: "2026-06-30" },
      state: "expired",
      usable: false,
    },
  ] as const)("rozliší: $label", ({ dates, state, usable }) => {
    const result = resolveOfferPrice(
      { price_total: 100, ...dates },
      "display",
      TODAY,
    );
    expect(result.validityState).toBe(state);
    expect(result.isPubliclyUsable).toBe(usable);
    if (state === "expired") expect(result.blockedReasons).toContain("expired");
  });

  it("neznámá platnost není veřejně použitelná", () => {
    const result = resolveOfferPrice({ price_total: 100 }, "display", TODAY);
    expect(result.validityState).toBe("unknown");
    expect(result.isPubliclyUsable).toBe(false);
    expect(result.blockedReasons).toContain("unknown_validity");
  });

  it("savingsAmount nikdy není záporné", () => {
    const result = resolveOfferPrice(
      activePriceInput({ price_total: 100, price_standard: 80 }),
      "comparison",
      TODAY,
    );
    expect(result.savingsAmount).toBeNull();
  });

  it("corrected cena nepřepíše výhodnější loyalty roli", () => {
    const result = resolveOfferPrice(
      activePriceInput({
        price_corrected_total: 95,
        price_total: 120,
        price_with_loyalty_card: 80,
        has_loyalty_card_price: true,
      }),
      "display",
      TODAY,
    );
    expect(result).toMatchObject({
      effectivePrice: 80,
      effectivePriceRole: "loyalty",
      sourceField: "price_with_loyalty_card",
      requiresLoyaltyCard: true,
    });
  });

  it.each([
    [{ price_total: 100 }, "total", "price_total"],
    [{ price_standard: 100 }, "standard", "price_standard"],
    [
      { price_total: 100, price_after_sale: 90 },
      "sale",
      "price_after_sale",
    ],
    [
      {
        price_total: 100,
        price_with_loyalty_card: 80,
        has_loyalty_card_price: true,
      },
      "loyalty",
      "price_with_loyalty_card",
    ],
    [
      { price_total: 100, price_corrected_total: 90 },
      "corrected",
      "price_corrected_total",
    ],
  ] as const)(
    "sourceField odpovídá vybrané roli %s",
    (input, role, sourceField) => {
      const result = resolveOfferPrice(
        activePriceInput(input),
        "unit-price",
        TODAY,
      );
      expect(result.effectivePriceRole).toBe(role);
      expect(result.sourceField).toBe(sourceField);
    },
  );

  it("má připravenou politiku pro všechny kontexty", () => {
    expect(Object.keys(OFFER_PRICE_CONTEXT_POLICIES).sort()).toEqual([
      "comparison",
      "display",
      "shopping",
      "unit-price",
    ]);
  });
});
