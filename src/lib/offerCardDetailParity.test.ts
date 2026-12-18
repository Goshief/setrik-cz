import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import { formatDateCs } from "@/lib/offerDisplay";
import {
  filterAndPaginateAkceOffers,
  type AkceFilters,
} from "@/lib/akceOffersPage";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import { buildOfferDetailViewModel } from "@/lib/offerDetailViewModel";
import { resolveOfferPrice } from "@/domain/offers/priceModel";

const TODAY = "2026-07-29";

function offer(overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id: "107",
    store_id: "kaufland",
    extracted_name: "Banány 1 kg",
    normalized_name: "banany 1 kg",
    price_total: 31.9,
    price_standard: 44.9,
    price_after_sale: 31.9,
    price_with_loyalty_card: 29.99,
    has_loyalty_card_price: true,
    promo_type: "loyalty_card",
    brand: "Fresh",
    category: "Ovoce",
    pack_qty: 1,
    pack_unit: "kg",
    pack_unit_qty: 1,
    unit_base: "kg",
    unit_base_qty: 1,
    unit_price_value: 31.9,
    unit_price_unit: "CZK/kg",
    valid_from: "2026-05-08",
    valid_to: "2026-07-31",
    review_status: "published",
    review_reason: null,
    ...overrides,
  };
}

function filters(sort: AkceFilters["sort"] = "recommended"): AkceFilters {
  return {
    q: "",
    store: "",
    category: "",
    validity: "",
    promo: "",
    loyaltyOnly: false,
    minPrice: null,
    maxPrice: null,
    sort,
    page: 1,
  };
}

describe("offer card and detail parity", () => {
  it("keeps identity, prices, unit, category, validity, image and URL on one offer", () => {
    const row = offer({
      approved_image_key: "kaufland-banany-1-kg-107.jpg",
    });
    const card = mapOfferRowToProductCard(row, 0, TODAY);
    const detail = buildOfferDetailViewModel(row, "active", TODAY);
    const cardPublicPrice = resolveOfferPrice(row, "shopping", TODAY);

    expect(card.id).toBe(detail.identity.offerId);
    expect(card.offerIdRaw).toBe(String(row.id));
    expect(card.name).toBe(detail.identity.name);
    expect(card.store).toBe(detail.identity.storeName);
    expect(cardPublicPrice.effectivePrice).toBe(detail.pricing.mainPriceKc);
    expect(card.originalPrice).toBe(detail.pricing.referencePriceKc);
    expect(card.loyaltyPrice).toBe(detail.pricing.loyaltyPriceKc);
    expect(card.unitPriceValue).toBe(detail.pricing.unitPriceKc);
    expect(card.categoryRaw).toBe(detail.identity.category);
    expect(card.validFrom).toBe(formatDateCs(detail.validity.validFrom));
    expect(card.validUntil).toBe(formatDateCs(detail.validity.validTo));
    expect(card.imageUrl).toBe(detail.identity.imageUrl);
    expect(card.imageFallbackUrl).toBe(detail.identity.imageFallbackUrl);
    expect(card.detailPath).toBe(detail.identity.canonicalPath);
    expect(card.detailPath).toBe("/nabidky/banany-1-kg-kaufland-107");
  });

  it("použije na kartě i detailu stejnou označitelnou obecnou ilustraci", () => {
    const row = offer({
      extracted_name: "Gouda plátky 100 g",
      normalized_name: "gouda platky 100 g",
      category: "Mléčné výrobky",
      approved_image_key: null,
    });
    const card = mapOfferRowToProductCard(row, 0, TODAY);
    const detail = buildOfferDetailViewModel(row, "active", TODAY);

    expect(card.imageUrl).toBeNull();
    expect(card.imageUrl).toBe(detail.identity.imageUrl);
    expect(card.imageFallbackUrl).toBe(detail.identity.imageFallbackUrl);
    expect(card.imageFallbackUrl).toContain("/platkovy_syr.webp");
    expect(card.imageConfidence).toBe(detail.identity.imageConfidence);
    expect(card.imageSource).toBe(detail.identity.imageSource);
  });

  it("provides the effective sale price needed to recompute the rendered card unit", () => {
    const row = offer({
      id: "1",
      extracted_name: "Máslo 250 g",
      normalized_name: "maslo 250 g",
      price_total: 50,
      price_standard: 60,
      price_after_sale: 40,
      price_with_loyalty_card: null,
      has_loyalty_card_price: false,
      pack_qty: 0.25,
      pack_unit: "kg",
      pack_unit_qty: 0.25,
      unit_base: "kg",
      unit_base_qty: 0.25,
      unit_price_value: 200,
      unit_price_unit: "CZK/kg",
    });
    const card = mapOfferRowToProductCard(row, 0, TODAY);
    const detail = buildOfferDetailViewModel(row, "active", TODAY);

    expect(card.currentPrice).toBe(40);
    expect(detail.pricing.mainPriceKc).toBe(40);
    expect(card.unitPriceValue).toBe(200);
    expect(detail.pricing.unitPriceKc).toBe(160);
    expect(card.loyaltyPrice).toBeNull();
    expect(detail.pricing.loyaltyPriceKc).toBeNull();
  });

  it("sorts by the effective unit price rendered on card and detail", () => {
    const discounted = offer({
      id: "1",
      extracted_name: "Máslo 250 g",
      normalized_name: "maslo 250 g",
      price_total: 50,
      price_after_sale: 40,
      price_with_loyalty_card: null,
      has_loyalty_card_price: false,
      pack_qty: 0.25,
      pack_unit_qty: 0.25,
      unit_price_value: 200,
    });
    const regular = offer({
      id: "2",
      extracted_name: "Máslo 250 g",
      normalized_name: "maslo 250 g",
      price_total: 45,
      price_after_sale: null,
      price_with_loyalty_card: null,
      has_loyalty_card_price: false,
      pack_qty: 0.25,
      pack_unit_qty: 0.25,
      unit_price_value: 180,
    });

    const result = filterAndPaginateAkceOffers(
      [regular, discounted],
      filters("unit_price_asc"),
      TODAY,
    );

    expect(result.offers.map((row) => row.id)).toEqual(["1", "2"]);
    expect(
      result.offers.map(
        (row) =>
          buildOfferDetailViewModel(row, "active", TODAY).pricing.unitPriceKc,
      ),
    ).toEqual([160, 180]);
  });

  it("handles missing fields, a long Czech name and an expired offer safely", () => {
    const missingPrice = offer({
      id: "3",
      price_total: null,
      price_standard: null,
      price_after_sale: null,
      price_with_loyalty_card: null,
    });
    const missingDate = offer({
      id: "4",
      valid_from: null,
      valid_to: null,
    });
    const sparseLongName = offer({
      id: "5",
      store_id: null,
      extracted_name:
        "Výběrový čerstvý smetanový jogurt s českými jahodami a vanilkou 250 g",
      normalized_name:
        "vyberovy cerstvy smetanovy jogurt s ceskymi jahodami a vanilkou 250 g",
      brand: null,
      category: null,
      approved_image_key: null,
      image_url: null,
      candidate_image_url: null,
    });
    const expired = offer({
      id: "6",
      valid_from: "2026-07-01",
      valid_to: "2026-07-20",
    });

    const result = filterAndPaginateAkceOffers(
      [missingPrice, missingDate, sparseLongName, expired],
      filters(),
      TODAY,
    );
    expect(result.offers.map((row) => row.id)).toEqual(["5"]);

    const missingPriceDetail = buildOfferDetailViewModel(
      missingPrice,
      "unknown",
      TODAY,
    );
    expect(missingPriceDetail.pricing.mainPriceKc).toBeNull();

    const sparseCard = mapOfferRowToProductCard(sparseLongName, 0, TODAY);
    const sparseDetail = buildOfferDetailViewModel(
      sparseLongName,
      "active",
      TODAY,
    );
    expect(sparseCard.name).toBe(sparseDetail.identity.name);
    expect(sparseCard.store).toBe("–");
    expect(sparseDetail.identity.storeName).toBe("–");
    expect(sparseCard.imageUrl).toBeNull();
    expect(sparseDetail.identity.imageUrl).toBeNull();

    const expiredCard = mapOfferRowToProductCard(expired, 0, TODAY);
    const expiredDetail = buildOfferDetailViewModel(expired, "expired", TODAY);
    expect(expiredCard.status).toBe("not-worth");
    expect(expiredDetail.validity.status).toBe("expired");
    expect(expiredDetail.validity.endsToday).toBe(false);
  });
});
