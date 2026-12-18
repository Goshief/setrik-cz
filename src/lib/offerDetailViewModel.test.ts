import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildOfferDetailViewModel } from "@/lib/offerDetailViewModel";

function offer(overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id: "330",
    store_id: "albert",
    extracted_name: "Máslo 250 g",
    normalized_name: "maslo 250 g",
    price_total: 46.9,
    price_standard: 61.9,
    price_with_loyalty_card: 44.9,
    has_loyalty_card_price: true,
    promo_type: "sale_price",
    brand: "Albert",
    category: "Mléčné výrobky",
    pack_qty: 0.25,
    pack_unit_qty: 0.25,
    pack_unit: "kg",
    valid_from: "2026-07-01",
    valid_to: "2026-07-27",
    unit_price_value: 187.6,
    unit_price_unit: "CZK/kg",
    approved_image_key: "albert-maslo-250-g-330.jpg",
    source_type: "manual",
    review_status: "published",
    review_reason: null,
    ...overrides,
  };
}

describe("OfferDetailViewModel", () => {
  it("oddělí identitu, veřejnou cenu, loyalty cenu a doloženou dostupnost", () => {
    const row = offer();
    const vm = buildOfferDetailViewModel(row, "active", "2026-07-27");

    expect(vm.identity).toMatchObject({
      offerId: "330",
      canonicalSlug: "maslo-250-g-albert-330",
      canonicalPath: "/nabidky/maslo-250-g-albert-330",
      storeId: "albert",
      storeName: "Albert",
      name: "Máslo",
      packaging: "250 g",
      brand: "Albert",
      category: "Mléčné výrobky",
      imageConfidence: "exact",
      imageSource: "approved_product_asset",
    });
    expect(vm.identity.imageUrl).toContain(
      "/storage/v1/object/public/product-types/albert-maslo-250-g-330.jpg",
    );
    expect(vm.pricing).toMatchObject({
      mainPriceKc: 46.9,
      referencePriceKc: 61.9,
      savingsKc: 15,
      savingsPercent: 24,
      unitPriceKc: 187.6,
      unitLabel: "Kč / kg",
      loyaltyPriceKc: 44.9,
    });
    expect(vm.validity).toEqual({
      validFrom: "2026-07-01",
      validTo: "2026-07-27",
      endsToday: true,
      status: "active",
    });
    expect(vm.shopping.offer).toBe(row);
    expect(vm.shopping.listKey).toBe("p:330:albert:máslo");
    expect(vm.trust).toEqual({
      sourceLabel: null,
      sourceUrl: null,
      updatedAt: null,
    });
    expect(vm.availability).toEqual({
      hasPriceHistory: false,
      canCompareSameProduct: false,
      hasTrustedSourceUrl: false,
    });
  });

  it("nevymýšlí chybějící hodnoty ani nedůvěryhodný zdroj", () => {
    const vm = buildOfferDetailViewModel(
      offer({
        brand: null,
        category: null,
        pack_qty: null,
        pack_unit_qty: null,
        pack_unit: null,
        unit_price_value: null,
        unit_price_unit: null,
        price_standard: null,
        price_with_loyalty_card: null,
        has_loyalty_card_price: false,
        approved_image_key: null,
      }),
      "active",
      "2026-07-26",
    );

    expect(vm.identity.packaging).toBeNull();
    expect(vm.identity.brand).toBeNull();
    expect(vm.identity.category).toBeNull();
    expect(vm.identity.imageUrl).toBeNull();
    expect(vm.identity.imageFallbackUrl).toContain(
      "/storage/v1/object/public/product-types/maslo.webp",
    );
    expect(vm.identity.imageConfidence).toBe("product_type");
    expect(vm.identity.imageSource).toBe("inferred_product_type");
    expect(vm.pricing.referencePriceKc).toBeNull();
    expect(vm.pricing.savingsKc).toBeNull();
    expect(vm.pricing.savingsPercent).toBeNull();
    expect(vm.pricing.unitPriceKc).toBeNull();
    expect(vm.pricing.unitLabel).toBeNull();
    expect(vm.pricing.loyaltyPriceKc).toBeNull();
    expect(vm.trust.sourceLabel).toBeNull();
  });

  it("jednotkovou cenu počítá z veřejné nepodmíněné ceny, ne z loyalty ceny", () => {
    const vm = buildOfferDetailViewModel(
      offer({
        price_total: 50,
        price_after_sale: 40,
        price_with_loyalty_card: 35,
        has_loyalty_card_price: true,
        unit_price_value: 200,
      }),
      "active",
      "2026-07-27",
    );

    expect(vm.pricing.mainPriceKc).toBe(40);
    expect(vm.pricing.unitPriceKc).toBe(160);
    expect(vm.pricing.unitLabel).toBe("Kč / kg");
    expect(vm.pricing.loyaltyPriceKc).toBe(35);
  });
});
