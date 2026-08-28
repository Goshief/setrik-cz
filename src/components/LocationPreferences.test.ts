import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./LocationPreferences.tsx", import.meta.url), "utf8");
const mapSource = readFileSync(new URL("./StoreBranchesMap.tsx", import.meta.url), "utf8");

describe("LocationPreferences store branches", () => {
  it("načítá všechny aktivní pobočky podle zadaného města", () => {
    expect(source).toContain('.from("store_branches")');
    expect(source).toContain('.eq("is_active", true)');
    expect(source).toContain('.ilike("city", normalizedCity)');
    expect(source).toContain("Najít obchody");
    expect(source).toContain('data-testid="location-store-branches"');
  });

  it("neomezuje seznam poboček nastavením maxStores", () => {
    expect(source).not.toContain('.limit(prefs.maxStores)');
    expect(source).toContain("Obchody v okolí ({branches.length})");
  });

  it("zobrazuje interaktivní mapu a markery poboček", () => {
    expect(source).toContain("<StoreBranchesMap");
    expect(mapSource).toContain('data-testid="location-map"');
    expect(mapSource).toContain("L.marker");
    expect(mapSource).toContain("L.circle");
    expect(mapSource).toContain("fitBounds");
  });
});
