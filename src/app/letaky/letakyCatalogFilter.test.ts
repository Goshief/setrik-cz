import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  filterCatalogLeafletsByRetailer,
  formatLeafletPageCount,
  letakyCatalogPath,
  normalizeCatalogRetailerId,
  resolveCatalogRetailerSelection,
  selectValidCatalogLeaflets,
  uniqueCatalogRetailers,
} from "./letakyCatalogFilter";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";

const TODAY = "2026-09-04";

function leaflet(overrides: Partial<ActiveLeaflet> & Pick<ActiveLeaflet, "id" | "retailerId">): ActiveLeaflet {
  const name = overrides.retailerName ?? overrides.retailerId;
  return {
    retailerName: name,
    title: `${name}: akční leták`,
    validFrom: "2026-09-01",
    validTo: "2026-09-07",
    validLabel: "01.09.2026–07.09.2026",
    href: `/letaky/${overrides.id}`,
    coverHref: null,
    sourceUrl: null,
    pageCount: 8,
    mimeKind: "pdf",
    hasStoredDocument: true,
    ...overrides,
  };
}

const lidl = leaflet({
  id: "11111111-1111-4111-8111-111111111111",
  retailerId: "lidl",
  retailerName: "Lidl",
});
const penny = leaflet({
  id: "22222222-2222-4222-8222-222222222222",
  retailerId: "penny",
  retailerName: "PENNY",
});
const expired = leaflet({
  id: "33333333-3333-4333-8333-333333333333",
  retailerId: "kaufland",
  retailerName: "Kaufland",
  validFrom: "2026-08-01",
  validTo: "2026-08-31",
  validLabel: "01.08.2026–31.08.2026",
});
const offerShaped = {
  id: "not-a-uuid",
  retailerId: "billa",
  retailerName: "Billa",
  title: "Sušenky 12,90 Kč",
  validFrom: "2026-09-01",
  validTo: "2026-09-07",
  validLabel: "12,90 Kč",
  href: "/nabidky/susenky-billa",
  coverHref: null,
  sourceUrl: null,
  pageCount: 1,
  mimeKind: "pdf" as const,
  hasStoredDocument: true,
};

describe("letaky catalog filter helpers", () => {
  it("chip Všechny drží katalog na /letaky a retailer jen jako query, nikdy /obchody", () => {
    expect(letakyCatalogPath(null)).toBe("/letaky");
    expect(letakyCatalogPath("lidl")).toBe("/letaky?retailer=lidl");
    expect(letakyCatalogPath(" Lidl ")).toBe("/letaky?retailer=lidl");
    expect(letakyCatalogPath("lidl")).not.toContain("/obchody");
    expect(letakyCatalogPath("lidl")).not.toContain("/nabidky");
  });

  it("unikátní retailery bere jen z aktuálně platných letáků a řadí je česky", () => {
    const valid = selectValidCatalogLeaflets([penny, lidl, expired, offerShaped], TODAY);
    expect(valid.map((item) => item.id)).toEqual([penny.id, lidl.id]);
    expect(uniqueCatalogRetailers(valid)).toEqual([
      { id: "lidl", name: "Lidl" },
      { id: "penny", name: "PENNY" },
    ]);
  });

  it("filtr retailerId nechá Všechny = celý seznam a lidl jen Lidl", () => {
    const all = filterCatalogLeafletsByRetailer([lidl, penny], null);
    expect(all).toHaveLength(2);
    const onlyLidl = filterCatalogLeafletsByRetailer([lidl, penny], "LIDL");
    expect(onlyLidl.map((item) => item.id)).toEqual([lidl.id]);
    expect(onlyLidl[0]?.href).toBe(`/letaky/${lidl.id}`);
    expect(onlyLidl[0]?.href).not.toContain("/obchody");
    expect(onlyLidl[0]?.href).not.toContain("/nabidky");
  });

  it("neznámý ?retailer= spadne zpět na Všechny", () => {
    const retailers = uniqueCatalogRetailers([lidl, penny]);
    expect(resolveCatalogRetailerSelection(retailers, "lidl")).toBe("lidl");
    expect(resolveCatalogRetailerSelection(retailers, "tesco")).toBeNull();
    expect(normalizeCatalogRetailerId("")).toBeNull();
  });

  it("expirovaný řádek vyřadí, i když API filtr minulo", () => {
    const visible = selectValidCatalogLeaflets([expired, lidl], TODAY);
    expect(visible.map((item) => item.id)).toEqual([lidl.id]);
  });

  it("formátuje volitelný počet stran", () => {
    expect(formatLeafletPageCount(1)).toBe("1 strana");
    expect(formatLeafletPageCount(3)).toBe("3 strany");
    expect(formatLeafletPageCount(12)).toBe("12 stran");
    expect(formatLeafletPageCount(null)).toBeNull();
  });

  it("UI filtr i live katalog nesměřují na /obchody ani /nabidky", () => {
    const filterUi = readFileSync(new URL("./LetakyRetailerFilter.tsx", import.meta.url), "utf8");
    const live = readFileSync(new URL("./LetakyCatalogLive.tsx", import.meta.url), "utf8");
    const view = readFileSync(new URL("./LetakyCatalogView.tsx", import.meta.url), "utf8");
    for (const source of [filterUi, live, view]) {
      expect(source).not.toContain("/obchody");
      expect(source).not.toContain("/nabidky");
    }
    expect(filterUi).toContain("Všechny");
    expect(filterUi).toContain("<button");
    expect(live).toContain("ACTIVE_LEAFLETS_API_PATH");
    expect(live).toContain("letakyCatalogPath");
  });
});
