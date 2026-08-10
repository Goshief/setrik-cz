import { describe, expect, it } from "vitest";
import { preferLoyaltyRowWhenFlyerPairExists } from "@/lib/mergeFlyerLoyaltyOffers";
import type { OfferRow } from "@/lib/offerDisplay";

/** Minimální řádek pro unit test — zbytek typu netestujeme. */
function base(over: Partial<OfferRow> = {}): OfferRow {
  return {
    id: "1",
    store_id: "lidl",
    extracted_name: "Máslo 250 g",
    normalized_name: "máslo 250 g",
    comparable_group_key: null,
    price_total: 49.9,
    brand: "Pilos",
    category: "Mléčné",
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
    promo_type: null,
    image_url: null,
    approved_image_key: null,
    ...over,
  } as OfferRow;
}

describe("preferLoyaltyRowWhenFlyerPairExists", () => {
  it("přenese image_url z letákového řádku na věrnostní, když loyalty nemá HTTPS ořez", () => {
    const leafletUrl = "https://storage.example/leaflet-crop.png";
    const flyer: OfferRow = {
      ...base(),
      id: "flyer-1",
      promo_type: "flyer",
      image_url: leafletUrl,
      approved_image_key: null,
    };
    const loyalty: OfferRow = {
      ...base(),
      id: "loyal-1",
      promo_type: "loyalty_card",
      image_url: null,
      approved_image_key: "butter",
    };
    const [row] = preferLoyaltyRowWhenFlyerPairExists([flyer, loyalty]);
    expect(row?.image_url).toBe(leafletUrl);
    expect(row?.promo_type).toBe("loyalty_card");
  });

  it("nepřepíše existující HTTPS image_url na loyalty řádku", () => {
    const own = "https://storage.example/loyalty-own.png";
    const flyer: OfferRow = {
      ...base(),
      id: "f",
      promo_type: "flyer",
      image_url: "https://storage.example/from-flyer.png",
    };
    const loyalty: OfferRow = {
      ...base(),
      id: "l",
      promo_type: "loyalty_card",
      image_url: own,
    };
    const [row] = preferLoyaltyRowWhenFlyerPairExists([flyer, loyalty]);
    expect(row?.image_url).toBe(own);
  });

  it("bez páru flyer+loyalty vrátí řádky beze změny pořadí skupiny", () => {
    const only: OfferRow = { ...base(), id: "a", promo_type: "flyer", image_url: null };
    expect(preferLoyaltyRowWhenFlyerPairExists([only])).toEqual([only]);
  });
});
