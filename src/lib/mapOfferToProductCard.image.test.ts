import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  enrichOffersWithCardImageUrls,
  mapOfferRowToProductCard,
} from "@/lib/mapOfferToProductCard";

function offer(overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id: "362",
    store_id: "albert",
    extracted_name: "Kuřecí šunka 100 g",
    normalized_name: "Kuřecí šunka",
    price_total: 19.9,
    brand: "Albert",
    category: "Maso a uzeniny",
    valid_from: "2026-07-01",
    valid_to: "2026-07-31",
    unit_price_value: 199,
    unit_price_unit: "CZK/kg",
    review_status: "approved",
    review_reason: null,
    ...overrides,
  };
}

describe("mapOfferRowToProductCard image trust", () => {
  it("pro nabídku bez přesného assetu vrátí označitelný obecný fallback, ne produktovou fotografii", () => {
    const card = mapOfferRowToProductCard(offer(), 0, "2026-07-27");

    expect(card.imageUrl).toBeNull();
    expect(card.imageFallbackUrl).toContain("sunka.webp");
    expect(card.imageConfidence).toBe("product_type");
    expect(card.imageSource).toBe("inferred_product_type");
  });

  it("přenese pouze produktově specifický schválený obrázek jako exact", () => {
    const card = mapOfferRowToProductCard(
      offer({ approved_image_key: "albert-kureci-sunka-362.jpg" }),
      0,
      "2026-07-27",
    );

    expect(card.imageUrl).toContain("albert-kureci-sunka-362.jpg");
    expect(card.imageFallbackUrl).toContain("sunka.webp");
    expect(card.imageConfidence).toBe("exact");
    expect(card.imageSource).toBe("approved_product_asset");
  });

  it("serverové obohacení může použít ověřený produktový typ jako ilustrační obrázek", () => {
    const [generic, candidate] = enrichOffersWithCardImageUrls([
      offer({ approved_image_key: "sunka.png" }),
      offer({
        id: "363",
        candidate_image_url: "https://cdn.example.test/candidate.jpg",
      }),
    ]);

    expect(generic).toMatchObject({
      card_image_confidence: "product_type",
      card_image_source: "approved_product_type",
    });
    expect(generic?.card_image_url).toContain("sunka.webp");
    expect(generic?.card_image_fallback_url).toContain("sunka.webp");

    expect(candidate).toMatchObject({
      card_image_url: null,
      card_image_confidence: "probable",
      card_image_source: "candidate_asset",
    });
    expect(candidate?.card_image_fallback_url).toContain("sunka.webp");
  });
});
