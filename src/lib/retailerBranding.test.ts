import { describe, expect, it } from "vitest";
import { getApprovedLogoPath, getRetailerBranding, RETAILER_BRANDING } from "./retailerBranding";

const EXPECTED = ["albert", "billa", "teta", "lidl", "dm", "rossmann", "tesco", "kaufland", "penny", "globus"];

describe("retailer branding display gate", () => {
  it("contains all ten physical retailer brands", () => {
    expect(Object.keys(RETAILER_BRANDING).sort()).toEqual([...EXPECTED].sort());
  });

  it("uses local Šetřík-made alternatives for every retailer", () => {
    for (const retailerId of EXPECTED) {
      const brand = getRetailerBranding(retailerId);
      expect(brand.assetKind).toBe("custom");
      expect(brand.logoPath).toBe(`/store-logos/custom-${retailerId}.svg`);
      expect(getApprovedLogoPath(retailerId)).toBe(brand.logoPath);
      expect(brand.logoPath).not.toContain("http");
      expect(brand.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(["supermarket", "drogerie"]).toContain(brand.category);
    }
  });

  it("keeps legal status separate from custom artwork", () => {
    for (const retailerId of EXPECTED.filter((id) => id !== "globus")) {
      expect(getRetailerBranding(retailerId).legalStatus).toBe("pending");
    }
    expect(getRetailerBranding("globus").legalStatus).toBe("approved");
  });

  it("uses a neutral fallback for unknown retailers", () => {
    const brand = getRetailerBranding("unknown-shop");
    expect(brand.legalStatus).toBe("not_approved");
    expect(brand.assetKind).toBeNull();
    expect(brand.logoPath).toBeNull();
    expect(brand.fallbackLabel).toBe("unknown-shop");
    expect(brand.color).toBe("#64748b");
    expect(brand.category).toBe("other");
  });
});
