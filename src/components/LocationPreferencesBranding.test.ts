import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("location retailer branding contract", () => {
  it("renders the left retailer list through the legal branding manifest", () => {
    const picker = read("src/components/LocationPreferences.tsx");

    expect(picker).toContain('getRetailerBranding(group.retailerId)');
    expect(picker).toContain('getApprovedLogoPath(group.retailerId)');
    expect(picker).toContain('branding.fallbackLabel');
    expect(picker).toContain('branding.label');
    expect(picker).toContain('logoPath ? <img src={logoPath} alt="" /> : branding.fallbackLabel');
  });

  it("does not hardcode retailer logo assets in the location picker", () => {
    const picker = read("src/components/LocationPreferences.tsx");
    const retailerIds = ["albert", "billa", "teta", "lidl", "dm", "rossmann", "tesco", "kaufland", "penny", "globus"];

    for (const retailerId of retailerIds) {
      expect(picker).not.toContain(`/store-logos/${retailerId}.`);
    }
  });

  it("keeps branding client-side with no extra branch API fetch", () => {
    const picker = read("src/components/LocationPreferences.tsx");
    expect(picker.match(/\/api\/location\/branches\?/g) ?? []).toHaveLength(1);
  });
});
