import { describe, expect, it } from "vitest";
import { getApprovedLogoPath, getRetailerBranding, RETAILER_BRANDING } from "./retailerBranding";

const EXPECTED = ["albert", "billa", "teta", "lidl", "dm", "rossmann", "tesco", "kaufland", "penny", "globus"];

describe("retailer branding legal gate", () => {
  it("contains all ten physical retailer brands", () => {
    expect(Object.keys(RETAILER_BRANDING).sort()).toEqual([...EXPECTED].sort());
  });

  it("does not expose any official logo before approval", () => {
    for (const retailerId of EXPECTED) {
      const brand = getRetailerBranding(retailerId);
      expect(brand.legalStatus).toBe("pending");
      expect(brand.logoPath).toBeNull();
      expect(getApprovedLogoPath(retailerId)).toBeNull();
    }
  });

  it("uses a neutral fallback for unknown retailers", () => {
    const brand = getRetailerBranding("unknown-shop");
    expect(brand.legalStatus).toBe("not_approved");
    expect(brand.logoPath).toBeNull();
    expect(brand.fallbackLabel).toBe("UN");
  });
});
