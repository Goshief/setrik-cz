import { describe, expect, it } from "vitest";
import {
  DEV_IMAGE_LEAFLET_ID,
  DEV_PDF_LEAFLET_ID,
  buildDevLeafletLoadResult,
  buildSimplePdf,
  isDevLeafletFixtureId,
  shouldServeDevLeafletFixtures,
  solidPng,
} from "./devLeafletFixtures";

describe("dev leaflet fixtures", () => {
  it("never activates outside local development", () => {
    expect(shouldServeDevLeafletFixtures("development")).toBe(true);
    expect(shouldServeDevLeafletFixtures("production")).toBe(false);
    expect(shouldServeDevLeafletFixtures("test")).toBe(false);
  });

  it("exposes two local documents that are not Lidl/Kaufland/Billa/Albert store cards", () => {
    const loaded = buildDevLeafletLoadResult();
    expect(loaded.leaflets).toHaveLength(2);
    expect(isDevLeafletFixtureId(DEV_IMAGE_LEAFLET_ID)).toBe(true);
    expect(isDevLeafletFixtureId(DEV_PDF_LEAFLET_ID)).toBe(true);

    for (const leaflet of loaded.leaflets) {
      expect(leaflet.href).toBe(`/letaky/${leaflet.id}`);
      expect(leaflet.coverHref).toBe(`/api/letaky/${leaflet.id}/cover`);
      expect(leaflet.href).not.toContain("/obchody");
      expect(leaflet.href).not.toContain("/nabidky");
      expect(leaflet.retailerId).not.toMatch(/^(lidl|kaufland|billa|albert)$/);
      expect(leaflet.retailerName).not.toMatch(/Lidl|Kaufland|Billa|Albert/);
      expect(leaflet.title).not.toMatch(/\d+(?:[.,]\d+)?\s*Kč/);
    }

    const pdf = loaded.leaflets.find((item) => item.id === DEV_PDF_LEAFLET_ID);
    expect(pdf?.pageCount).toBe(3);
    expect(pdf?.mimeKind).toBe("pdf");
  });

  it("builds real PNG and multi-page PDF bytes for the local viewer", () => {
    const png = solidPng(8, 8, [16, 185, 129]);
    expect(png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(
      true,
    );
    const pdf = buildSimplePdf(["strana 1", "strana 2"]);
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pdf.toString("latin1")).toContain("/Count 2");
  });
});
