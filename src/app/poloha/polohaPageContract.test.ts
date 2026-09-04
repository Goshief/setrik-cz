import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("/poloha page contract", () => {
  it("server-renders the current location picker landmarks that production smoke checks", () => {
    const page = read("src/app/poloha/page.tsx");
    const picker = read("src/components/LocationPreferences.tsx");
    const bootstrap = read("src/components/LocationPreferencesBootstrap.tsx");
    const ci = read(".github/workflows/ci.yml");
    expect(page).toContain("<LocationPreferencesBootstrap");
    expect(bootstrap).toContain("<LocationPreferences");
    expect(bootstrap).not.toContain("Načítám uloženou lokaci a mapu");
    expect(picker).toContain("Tvoje lokace");
    expect(picker).toContain("Hledat město nebo adresu");
    expect(picker).toContain("Použít moji aktuální polohu");
    expect(picker).toContain("Vzdálenost");
    expect(picker).toContain("Do kolika obchodů chcete jet?");
    expect(picker).toContain("DEFAULT_LOCATION_PREFERENCES");
    expect(picker).toContain('window.addEventListener("setrik-location-changed"');
    expect(ci).toContain('require_text /tmp/poloha-body "Tvoje lokace"');
    expect(ci).toContain('require_text /tmp/poloha-body "Hledat město nebo adresu"');
    expect(ci).toContain('require_text /tmp/poloha-body "Použít moji aktuální polohu"');
    expect(ci).toContain('require_text /tmp/poloha-body "Vzdálenost"');
    expect(ci).toContain('require_text /tmp/poloha-body "Do kolika obchodů chcete jet?"');
    expect(ci).not.toContain("Kde chcete nakupovat?");
    expect(ci).not.toContain("Jak daleko chcete pro nabídky?");
  });

  it("clusters, filters and groups already loaded branches without extra database requests", () => {
    const picker = read("src/components/LocationPreferences.tsx");
    expect(picker).toContain("function clusterBranches");
    expect(picker).toContain('map.on("zoomend", renderMapLayers)');
    expect(picker).toContain("clusterBranches(filteredBranches, zoom");
    expect(picker).toContain("retailerGroups.map((group)");
    expect(picker).toContain("filteredBranches");
    expect(picker).toContain("expandedRetailers");
    expect(picker).toContain("bez dalšího dotazu do databáze");
    const branchFetches = picker.match(/fetch\(`\/api\/location\/branches\?/g) ?? [];
    expect(branchFetches).toHaveLength(1);
    expect(picker).not.toContain('map.on("moveend"');
    expect(picker).not.toContain('map.on("dragend"');
  });

  it("renders Šetřík-made retailer identities in individual pins and numeric-only clusters", () => {
    const picker = read("src/components/LocationPreferences.tsx");
    const branding = read("src/lib/retailerBranding.ts");
    expect(picker).toContain("getRetailerBranding");
    expect(picker).toContain("function retailerMarkerHtml");
    expect(picker).toContain("branding.label");
    expect(picker).toContain("branding.color");
    expect(picker).toContain("L.divIcon");
    expect(picker).toContain("L.marker([Number(branch.latitude), Number(branch.longitude)]");
    expect(picker).toContain("function clusterMarkerHtml(count: number)");
    expect(picker).toContain("setrikBrandMapMarker");
    expect(picker).toContain("setrikClusterMapMarker");
    expect(picker).toContain("escapeHtml");
    expect(branding).toContain('assetKind: "custom"');
    expect(branding).toContain('if (brand.assetKind === "custom") return brand.logoPath');
    const branchFetches = picker.match(/fetch\(`\/api\/location\/branches\?/g) ?? [];
    expect(branchFetches).toHaveLength(1);
  });

  it("keeps map pins readable while zooming without adding branch requests", () => {
    const picker = read("src/components/LocationPreferences.tsx");
    expect(picker).toContain("function brandMarkerSize");
    expect(picker).toContain("const markerSize = brandMarkerSize(zoom, selected)");
    expect(picker).toContain("riseOnHover: true");
    expect(picker).toContain("zIndexOffset: selected ? 1200 : 100");
    expect(picker).toContain("popupAnchor");
    expect(picker).toContain(".setrikBrandMapMarker:hover");
    expect(picker).toContain("if (branchCount <= 25 || zoom >= 15) return 0");
    const branchFetches = picker.match(/fetch\(`\/api\/location\/branches\?/g) ?? [];
    expect(branchFetches).toHaveLength(1);
  });

  it("loads the first saved location immediately, then debounces later changes and reuses cache", () => {
    const picker = read("src/components/LocationPreferences.tsx");
    expect(picker).toContain("BRANCH_QUERY_DEBOUNCE_MS = 650");
    expect(picker).toContain("branchQueryInitializedRef");
    expect(picker).toContain("if (!branchQueryInitializedRef.current)");
    expect(picker).toContain("setBranchQuery(nextQuery)");
    expect(picker).toContain("window.setTimeout");
    expect(picker).toContain("function branchQueryKey");
    expect(picker).toContain("branchCacheRef");
    expect(picker).toContain("branchCacheRef.current.get(branchQuery.key)");
    expect(picker).toContain("branchCacheRef.current.set(branchQuery.key, rows)");
    expect(picker).toContain("BRANCH_CACHE_LIMIT = 24");
    expect(picker).toContain("radius=${branchQuery.radiusKm}");
    expect(picker).not.toContain("radius=${draft.radiusKm}");
    expect(picker).toContain('const branchCountLabel = branchesLoading && branches.length === 0 ? "…" : String(filteredBranches.length)');
    expect(picker).toContain("branchesLoading && branches.length > 0");
    const branchFetches = picker.match(/fetch\(`\/api\/location\/branches\?/g) ?? [];
    expect(branchFetches).toHaveLength(1);
  });

  it("offers explicit 1/5/10 km empty-state expansion without automatic radius probing", () => {
    const picker = read("src/components/LocationPreferences.tsx");
    expect(picker).toContain("EMPTY_RADIUS_OPTIONS = [1, 5, 10]");
    expect(picker).toContain("const chooseEmptyRadius = (radiusKm: number)");
    expect(picker).toContain("Zkusit {formatRadius(radiusKm)}");
    expect(picker).toContain("Šetřík nic automaticky nezkouší na pozadí.");
    expect(picker).toContain("EMPTY_RADIUS_OPTIONS.filter((radiusKm) => radiusKm > draft.radiusKm)");
    const branchFetches = picker.match(/fetch\(`\/api\/location\/branches\?/g) ?? [];
    expect(branchFetches).toHaveLength(1);
    expect(picker).not.toContain("Promise.all(EMPTY_RADIUS_OPTIONS");
    expect(picker).not.toContain("for (const radiusKm of EMPTY_RADIUS_OPTIONS)");
  });
});
