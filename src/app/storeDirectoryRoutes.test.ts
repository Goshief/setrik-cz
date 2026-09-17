import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) =>
  fs.readFileSync(path.join(root, relativePath), "utf8");

describe("P03 retailer and branch routes", () => {
  it("links store directory entries to retailer pages without losing offers deep-links", () => {
    const source = read("src/app/obchody/page.tsx");
    expect(source).toContain("/obchody/${encodeURIComponent(store.value)}");
    expect(source).toContain("/akce?store=${encodeURIComponent(store.value)}");
  });

  it("loads active branches through the public RLS-backed table", () => {
    const source = read("src/lib/storeDirectory.ts");
    expect(source).toContain('new URL("/rest/v1/store_branches", supabaseUrl)');
    expect(source).toContain('endpoint.searchParams.set("is_active", "eq.true")');
    expect(source).toContain('endpoint.searchParams.set("retailer_id", `eq.${retailerId}`)');
    expect(source).toContain("recoveryStoreBranches(retailerId)");
    expect(source).toContain("findRecoveryStoreBranch(retailerId, branchId)");
    expect(source).toContain('cache: "no-store"');
    expect(source).toContain("signal: controller.signal");
  });

  it("exposes retailer and branch pages with distance and empty states", () => {
    const retailer = read("src/app/obchody/[retailer]/page.tsx");
    const branch = read("src/app/obchody/[retailer]/[branch]/page.tsx");
    expect(retailer).toContain("<BranchDistance");
    expect(retailer).toContain("Pro tento řetězec teď nemáme ověřenou aktivní pobočku.");
    expect(branch).toContain("Aktivní pobočka");
    expect(branch).toContain("Upravit nákupní oblast");
    expect(branch).toContain("publikovatelnou aktivní nabídku");
  });

  it("computes branch distance from the saved user location", () => {
    const source = read("src/components/BranchDistance.tsx");
    expect(source).toContain("readLocationPreferences");
    expect(source).toContain("distanceKm(");
    expect(source).toContain('window.addEventListener("setrik-location-changed", refresh)');
  });
});
