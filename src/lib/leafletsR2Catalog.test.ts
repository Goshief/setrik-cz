import { describe, expect, it, vi } from "vitest";

vi.mock("@/data/leafletsR2Manifest.json", () => ({
  default: {
    generatedAt: "2026-09-22T08:00:00Z",
    leaflets: [
      ...[1, 2, 3].map((n) => ({
        id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
        retailer_id: "billa",
        filename: `BILLA katalog ${n}`,
        source_url: null,
        valid_from: "2026-09-02",
        valid_to: "2026-09-29",
        created_at: `2026-09-0${n}T00:00:00Z`,
        page_count: n * 2,
        has_stored_document: true,
        cover_url: `https://letaky.example.cz/letaky/billa/${n}/cover.webp`,
        pdf_url: `https://letaky.example.cz/letaky/billa/${n}/original.pdf`,
      })),
      {
        id: "00000000-0000-4000-8000-000000000004",
        retailer_id: "penny",
        filename: "Expired",
        source_url: null,
        valid_from: "2026-09-01",
        valid_to: "2026-09-21",
        created_at: "2026-09-01T00:00:00Z",
        page_count: 2,
        has_stored_document: true,
        cover_url: "https://letaky.example.cz/expired.webp",
        pdf_url: "https://letaky.example.cz/expired.pdf",
      },
    ],
  },
}));

import { getR2ActiveLeaflets, hasR2LeafletManifest } from "./leafletsR2Catalog";

describe("R2 leaflet catalog", () => {
  it("renders all three distinct BILLA editions without querying the database", () => {
    expect(hasR2LeafletManifest()).toBe(true);
    const leaflets = getR2ActiveLeaflets("2026-09-22", 8);
    expect(leaflets).toHaveLength(3);
    expect(leaflets.map((leaflet) => leaflet.title)).toEqual(
      expect.arrayContaining(["BILLA katalog 1", "BILLA katalog 2", "BILLA katalog 3"]),
    );
    expect(leaflets.every((leaflet) => leaflet.fileHref?.startsWith("https://"))).toBe(true);
  });

  it("never returns expired PDFs even if they remain in the manifest", () => {
    expect(getR2ActiveLeaflets("2026-09-30", 8)).toHaveLength(0);
    expect(getR2ActiveLeaflets("2026-09-22", 2)).toHaveLength(2);
  });
});
