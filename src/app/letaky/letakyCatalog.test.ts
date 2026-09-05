import { describe, expect, it } from "vitest";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import {
  ALL_RETAILERS,
  filterLeafletsByRetailer,
  leafletRetailers,
  letakyCatalogPath,
  normalizeRetailerFilter,
  resolveRetailerFilter,
} from "./letakyCatalog";

function leaflet(id: string, retailerId: string, retailerName: string): ActiveLeaflet {
  return {
    id,
    retailerId,
    retailerName,
    title: `${retailerName} leták`,
    validFrom: "2026-09-01",
    validTo: "2026-09-07",
    validLabel: "1. 9. 2026–7. 9. 2026",
    pageCount: 24,
    coverHref: `/api/letaky/${id}/cover`,
    href: `/letaky/${id}`,
    sourceUrl: null,
    mimeKind: "pdf",
    hasStoredDocument: true,
  };
}

const data = [
  leaflet("11111111-1111-4111-8111-111111111111", "lidl", "Lidl"),
  leaflet("22222222-2222-4222-8222-222222222222", "billa", "Billa"),
  leaflet("33333333-3333-4333-8333-333333333333", "lidl", "Lidl"),
];

describe("letaky catalog filter", () => {
  it("normalizes an empty filter to all", () => {
    expect(normalizeRetailerFilter(null)).toBe(ALL_RETAILERS);
    expect(normalizeRetailerFilter(" LIDL ")).toBe("lidl");
  });

  it("derives unique retailer chips with live leaflet counts", () => {
    expect(leafletRetailers(data)).toEqual([
      { id: "billa", name: "Billa", count: 1 },
      { id: "lidl", name: "Lidl", count: 2 },
    ]);
  });

  it("resolves unknown or dead retailer query params back to all", () => {
    const retailers = leafletRetailers(data);
    expect(resolveRetailerFilter(null, retailers)).toBe(ALL_RETAILERS);
    expect(resolveRetailerFilter("LIDL", retailers)).toBe("lidl");
    expect(resolveRetailerFilter("tesco", retailers)).toBe(ALL_RETAILERS);
    expect(resolveRetailerFilter("not-a-retailer", retailers)).toBe(ALL_RETAILERS);
  });

  it("filters documents without converting them to store or offer links", () => {
    const filtered = filterLeafletsByRetailer(data, "lidl");
    expect(filtered).toHaveLength(2);
    expect(filtered.every((item) => item.retailerId === "lidl")).toBe(true);
    expect(filtered.every((item) => item.href.startsWith("/letaky/"))).toBe(true);
    expect(JSON.stringify(filtered)).not.toContain("/obchody/");
    expect(JSON.stringify(filtered)).not.toContain("/nabidky/");
  });

  it("all preserves all active leaflets", () => {
    expect(filterLeafletsByRetailer(data, ALL_RETAILERS)).toEqual(data);
  });

  it("builds shareable retailer filter URLs", () => {
    expect(letakyCatalogPath(null)).toBe("/letaky");
    expect(letakyCatalogPath("all")).toBe("/letaky");
    expect(letakyCatalogPath("LIDL")).toBe("/letaky?retailer=lidl");
  });
});
