import { describe, expect, it } from "vitest";
import { inspectCatalogQuality, type CatalogQualityRow } from "@/lib/offerQualityCheck";

const row: CatalogQualityRow = {
  id: "42",
  title: "Mléko",
  price: 19.9,
  unitPrice: 19.9,
  packQuantity: 1,
  packUnit: "l",
  imageUrl: "https://cdn.example/mleko.jpg",
  validTo: "2026-10-06",
  loyaltyPrice: null,
  standardPrice: 24.9,
};

describe("offer quality check", () => {
  it("flags a bad price, a missing image and an expired offer without inventing savings", () => {
    const issues = inspectCatalogQuality([
      { ...row, id: "1", price: 0, imageUrl: null, validTo: "2026-10-01" },
      { ...row, id: "2", price: 0.2 },
      { ...row, id: "3", packQuantity: null, unitPrice: null },
      { ...row, id: "4", loyaltyPrice: 30, standardPrice: 20 },
    ], "2026-10-04");

    expect(issues.map((issue) => issue.code)).toEqual([
      "nonpositive_price",
      "missing_image",
      "expired",
      "suspicious_low_price",
      "missing_pack",
      "loyalty_above_standard",
    ]);
    expect(issues.some((issue) => /úspor/.test(issue.message) && /Kč/.test(issue.message))).toBe(false);
    expect(issues[0]?.href).toBe("/admin/editor?offerId=1");
  });

  it("stays quiet for a complete current offer", () => {
    expect(inspectCatalogQuality([row], "2026-10-04")).toEqual([]);
  });
});
