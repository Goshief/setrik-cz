import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("location retailer branding contract", () => {
  it("renders list, map pins and legend from one retailer manifest", () => {
    const picker = read("src/components/LocationPreferences.tsx");

    expect(picker).toContain('getRetailerBranding(group.retailerId)');
    expect(picker).toContain('getRetailerBranding(branch.retailer_id)');
    expect(picker).toContain('Object.values(RETAILER_BRANDING)');
    expect(picker).toContain('className="retailerBrandBadge');
    expect(picker).toContain('className="retailerLegendPin"');
    expect(picker).toContain('setrikBrandMapMarker');
  });

  it("has client-only supermarket and drogerie filters", () => {
    const picker = read("src/components/LocationPreferences.tsx");
    expect(picker).toContain('{ id: "all", label: "Všechny" }');
    expect(picker).toContain('{ id: "supermarket", label: "Supermarkety" }');
    expect(picker).toContain('{ id: "drogerie", label: "Drogerie" }');
    expect(picker).toContain('getRetailerBranding(branch.retailer_id).category === retailerFilter');
  });

  it("keeps numeric-only clusters and custom pin labels", () => {
    const picker = read("src/components/LocationPreferences.tsx");
    expect(picker).toContain('setrikClusterMapMarker');
    expect(picker).toContain('>${count}</div>');
    expect(picker).toContain('>${escapeHtml(branding.label)}</span>');
  });

  it("keeps branding client-side with no extra branch API fetch", () => {
    const picker = read("src/components/LocationPreferences.tsx");
    expect(picker.match(/\/api\/location\/branches\?/g) ?? []).toHaveLength(1);
  });
});
