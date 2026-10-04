import { describe, expect, it } from "vitest";
import { previewImportBatch } from "@/lib/importPreview";

describe("import preview", () => {
  it("counts quarantined rows and duplicate offers without saving them", () => {
    const result = previewImportBatch([
      {
        store_id: "lidl",
        source_type: "leaflet",
        currency: "CZK",
        extracted_name: "Mléko",
        price_total: 19.9,
      },
      {
        store_id: "lidl",
        source_type: "leaflet",
        currency: "CZK",
        extracted_name: "Mléko",
        price_total: "19,90",
      },
      {
        store_id: "lidl",
        source_type: "leaflet",
        currency: "CZK",
        extracted_name: "Chléb",
        price_total: -5,
      },
      {
        store_id: "",
        extracted_name: "",
      },
    ]);

    expect(result.total).toBe(4);
    expect(result.accepted).toBe(1);
    expect(result.quarantined.map((issue) => issue.reason)).toEqual([
      "missing_price",
      "negative_price",
      "missing_store_id",
    ]);
    expect(result.duplicates).toEqual([
      { key: "lidl|mleko|19.90", indexes: [0, 1], name: "Mléko" },
    ]);
  });
});
