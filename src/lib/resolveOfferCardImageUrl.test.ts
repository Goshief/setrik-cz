import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import { resolveOfferCardImageUrl } from "@/lib/mapOfferToProductCard";

function offer(overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id: "362",
    store_id: "albert",
    extracted_name: "Kuřecí šunka 100 g",
    normalized_name: "Kuřecí šunka",
    price_total: 19.9,
    brand: "Albert",
    category: "Maso a uzeniny",
    unit_price_value: 199,
    unit_price_unit: "CZK/kg",
    review_status: "approved",
    review_reason: null,
    ...overrides,
  };
}

describe("resolveOfferCardImageUrl", () => {
  it("vrací schválený konkrétní asset i ověřený produktový typ", () => {
    expect(resolveOfferCardImageUrl(offer())).toBeNull();
    expect(
      resolveOfferCardImageUrl(
        offer({ approved_image_key: "kureci_maso.png" }),
      ),
    ).toContain("kureci_maso.webp");
    expect(
      resolveOfferCardImageUrl(
        offer({ approved_image_key: "albert-kureci-sunka-362.jpg" }),
      ),
    ).toContain("albert-kureci-sunka-362.jpg");
  });
});
