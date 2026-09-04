import { describe, expect, it } from "vitest";
import { getApprovedLogoPath, getRetailerBranding, RETAILER_BRANDING } from "./retailerBranding";

const EXPECTED = ["albert", "billa", "teta", "lidl", "dm", "rossmann", "tesco", "kaufland", "penny", "globus"];
const PENDING = EXPECTED.filter((retailerId) => retailerId !== "globus");

describe("retailer branding legal gate", () => {
  it("contains all ten physical retailer brands", () => {
    expect(Object.keys(RETAILER_BRANDING).sort()).toEqual([...EXPECTED].sort());
  });

  it("keeps unapproved retailers gated while exposing the approved Globus asset", () => {
    for (const retailerId of PENDING) {
      const brand = getRetailerBranding(retailerId);
      expect(brand.legalStatus).toBe("pending");
      expect(brand.logoPath).toBeNull();
      expect(getApprovedLogoPath(retailerId)).toBeNull();
    }

    const globus = getRetailerBranding("globus");
    expect(globus.legalStatus).toBe("approved");
    expect(globus.logoPath).toContain("a.storyblok.com/f/228091/");
    expect(getApprovedLogoPath("globus")).toBe(globus.logoPath);
  });

  it("uses a neutral fallback for unknown retailers", () => {
    const brand = getRetailerBranding("unknown-shop");
    expect(brand.legalStatus).toBe("not_approved");
    expect(brand.logoPath).toBeNull();
    expect(brand.fallbackLabel).toBe("UN");
  });
});
