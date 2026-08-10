import { describe, expect, it } from "vitest";
import { stripTrailingPackSizeFromName } from "@/lib/offerNamePackHints";
import {
  displayNameFromOffer,
  normalizeProductNameForMatch,
} from "./normalizeName";

describe("stripTrailingPackSizeFromName", () => {
  it("odřízne hmotnost na konci (320 g)", () => {
    expect(
      stripTrailingPackSizeFromName("Mražená pizza salámová 320 g"),
    ).toBe("Mražená pizza salámová");
  });

  it("odřízne 6×500 ml", () => {
    expect(stripTrailingPackSizeFromName("Pivo 6×500 ml")).toBe("Pivo");
  });
});

describe("displayNameFromOffer", () => {
  it("nezobrazí 320 g v názvu", () => {
    expect(
      displayNameFromOffer({
        id: "1",
        extracted_name: "Mražená pizza salámová 320 g",
        normalized_name: null,
        store_id: "lidl",
        price_total: 1,
        brand: null,
        category: null,
        unit_price_value: null,
        unit_price_unit: null,
        review_status: null,
        review_reason: null,
      }),
    ).toBe("Mražená pizza salámová");
  });
});

describe("normalizeProductNameForMatch", () => {
  it("maps diacritics and spacing", () => {
    const a = normalizeProductNameForMatch("Maslo 250 g");
    const b = normalizeProductNameForMatch("Máslo 250 g");
    expect(a).toBe(b);
  });

  it("maps comma decimals and volume", () => {
    const a = normalizeProductNameForMatch("Coca Cola Original 1,5L");
    const b = normalizeProductNameForMatch("Coca-Cola Original 1.5 l");
    expect(a).toBe(b);
  });

  it("handles word order via sorted tokens", () => {
    const a = normalizeProductNameForMatch("Cherry rajčata 250g");
    const b = normalizeProductNameForMatch("Rajčata cherry 250 g");
    expect(a).toBe(b);
  });
});
