import { describe, expect, it } from "vitest";
import {
  hasPublishableLeafletValidity,
  isCurrentlyValidLeaflet,
  isFailedLeafletProcessing,
  isValidLeafletYmd,
  leafletCoverApiPath,
  leafletDetailPath,
  parseActiveLeafletDocument,
  resolveActiveLeaflets,
  toPublicActiveLeaflet,
} from "./activeLeaflet";

const TODAY = "2026-09-05";

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    retailer_id: "lidl",
    source_url: "https://www.lidl.cz/letaky/aktualni.pdf",
    internal_leaflet_key: "lidl-2026-w36",
    valid_from: "2026-09-01",
    valid_to: "2026-09-07",
    created_at: "2026-09-01T08:00:00Z",
    storage_bucket: "leaflet-intake",
    storage_path: "lidl/lidl-2026-w36.pdf",
    page_count: 24,
    filename: "akcni-letak.pdf",
    processing_status: "ready",
    ...overrides,
  };
}

describe("ActiveLeaflet data contract", () => {
  it("maps a leaflet_documents row to a public leaflet DTO without storage internals", () => {
    const doc = parseActiveLeafletDocument(row());
    expect(doc).not.toBeNull();

    const pub = toPublicActiveLeaflet(doc!);
    expect(pub.id).toBe("11111111-1111-4111-8111-111111111111");
    expect(pub.href).toBe(leafletDetailPath(pub.id));
    expect(pub.coverHref).toBe(leafletCoverApiPath(pub.id));
    expect(pub.validFrom).toBe("2026-09-01");
    expect(pub.validTo).toBe("2026-09-07");
    expect(pub.pageCount).toBe(24);
    expect(pub.hasStoredDocument).toBe(true);
    expect(pub.mimeKind).toBe("pdf");
    expect(pub).not.toHaveProperty("storagePath");
    expect(pub).not.toHaveProperty("storageBucket");
    expect(pub).not.toHaveProperty("internalLeafletKey");
    expect(JSON.stringify(pub)).not.toContain("/nabidky/");
    expect(JSON.stringify(pub)).not.toContain("/obchody/");
  });

  it("accepts the safe RPC shape without exposing storage bucket/path", () => {
    const doc = parseActiveLeafletDocument({
      id: "aaaaaaaa-bbbb-4ccc-8ddd-000000000001",
      retailer_id: "billa",
      source_url: "https://www.billa.cz/akcni-letaky",
      valid_from: "2026-09-01",
      valid_to: "2026-09-07",
      created_at: "2026-09-02T08:00:00Z",
      page_count: 40,
      filename: "billa-velky-letak.pdf",
      has_stored_document: true,
    });

    expect(doc).not.toBeNull();
    expect(doc?.storageBucket).toBeNull();
    expect(doc?.storagePath).toBeNull();
    const pub = toPublicActiveLeaflet(doc!);
    expect(pub.hasStoredDocument).toBe(true);
    expect(pub.coverHref).toBe(leafletCoverApiPath(pub.id));
    expect(pub).not.toHaveProperty("storageBucket");
    expect(pub).not.toHaveProperty("storagePath");
  });

  it("requires a real document UUID, retailer and complete valid date range", () => {
    expect(parseActiveLeafletDocument(row({ id: "not-a-uuid" }))).toBeNull();
    expect(parseActiveLeafletDocument(row({ retailer_id: "" }))).toBeNull();
    expect(parseActiveLeafletDocument(row({ valid_from: null }))).toBeNull();
    expect(parseActiveLeafletDocument(row({ valid_to: null }))).toBeNull();
    expect(parseActiveLeafletDocument(row({ valid_from: "2026-09-08", valid_to: "2026-09-07" }))).toBeNull();
    expect(parseActiveLeafletDocument(row({ valid_from: "2026-02-30" }))).toBeNull();
    expect(parseActiveLeafletDocument(row({ valid_to: "2026-13-01" }))).toBeNull();
  });
});

describe("current leaflet validity rules", () => {
  it("accepts only real YYYY-MM-DD calendar dates", () => {
    expect(isValidLeafletYmd("2026-09-05")).toBe(true);
    expect(isValidLeafletYmd("2024-02-29")).toBe(true);
    expect(isValidLeafletYmd("2026-02-29")).toBe(false);
    expect(isValidLeafletYmd("2026-02-30")).toBe(false);
    expect(isValidLeafletYmd("2026-13-01")).toBe(false);
    expect(isValidLeafletYmd("05.09.2026")).toBe(false);
    expect(isValidLeafletYmd("2026-9-5")).toBe(false);
  });

  it("requires complete ordered publishable validity", () => {
    expect(hasPublishableLeafletValidity("2026-09-01", "2026-09-07")).toBe(true);
    expect(hasPublishableLeafletValidity("2026-09-05", "2026-09-05")).toBe(true);
    expect(hasPublishableLeafletValidity("2026-09-08", "2026-09-07")).toBe(false);
    expect(hasPublishableLeafletValidity("2026-02-30", "2026-03-05")).toBe(false);
  });

  it("uses inclusive validity bounds", () => {
    expect(isCurrentlyValidLeaflet(TODAY, "2026-09-10", TODAY)).toBe(true);
    expect(isCurrentlyValidLeaflet("2026-09-01", TODAY, TODAY)).toBe(true);
    expect(isCurrentlyValidLeaflet(TODAY, TODAY, TODAY)).toBe(true);
    expect(isCurrentlyValidLeaflet("2026-09-06", "2026-09-10", TODAY)).toBe(false);
    expect(isCurrentlyValidLeaflet("2026-08-01", "2026-09-04", TODAY)).toBe(false);
    expect(isCurrentlyValidLeaflet("2026-09-08", "2026-09-07", TODAY)).toBe(false);
    expect(isCurrentlyValidLeaflet("2026-09-01", "2026-09-07", "not-a-date")).toBe(false);
  });

  it("treats every terminal failed status as non-public, case-insensitively", () => {
    for (const status of ["failed", "error", "rejected", "cancelled", "canceled", " FAILED ", "Error"]) {
      expect(isFailedLeafletProcessing(status)).toBe(true);
    }
    for (const status of [null, "", "ready", "processing", "ready_for_review", "completed"]) {
      expect(isFailedLeafletProcessing(status)).toBe(false);
    }
  });

  it("filters expired, future and all failed documents", () => {
    const active = row();
    const expired = row({
      id: "22222222-2222-4222-8222-222222222222",
      internal_leaflet_key: "expired",
      valid_from: "2026-08-20",
      valid_to: "2026-09-04",
    });
    const future = row({
      id: "33333333-3333-4333-8333-333333333333",
      internal_leaflet_key: "future",
      valid_from: "2026-09-06",
      valid_to: "2026-09-12",
    });
    const failedRows = ["failed", "error", "rejected", "cancelled", "canceled"].map((status, index) =>
      row({
        id: `44444444-4444-4444-8444-44444444444${index}`,
        internal_leaflet_key: `failed-${status}`,
        processing_status: status,
      }),
    );

    expect(resolveActiveLeaflets([expired, future, ...failedRows, active], TODAY).map((item) => item.id)).toEqual([
      "11111111-1111-4111-8111-111111111111",
    ]);
  });
});

describe("active leaflet deduplication", () => {
  it("deduplicates the same retailer/period/source and keeps the newest row", () => {
    const older = row({
      id: "11111111-1111-4111-8111-111111111111",
      created_at: "2026-09-01T08:00:00Z",
    });
    const newer = row({
      id: "22222222-2222-4222-8222-222222222222",
      created_at: "2026-09-02T08:00:00Z",
    });

    const resolved = resolveActiveLeaflets([older, newer], TODAY);
    expect(resolved).toHaveLength(1);
    expect(resolved[0]?.id).toBe("22222222-2222-4222-8222-222222222222");
  });

  it("does not collapse two different leaflet sources from the same retailer and period", () => {
    const weekly = row({
      id: "11111111-1111-4111-8111-111111111111",
      internal_leaflet_key: "lidl-weekly",
    });
    const weekend = row({
      id: "22222222-2222-4222-8222-222222222222",
      internal_leaflet_key: "lidl-weekend",
      source_url: "https://www.lidl.cz/letaky/vikend.pdf",
      storage_path: "lidl/lidl-weekend.pdf",
    });

    expect(resolveActiveLeaflets([weekly, weekend], TODAY)).toHaveLength(2);
  });

  it("respects an explicit result limit and rejects non-positive limits", () => {
    const second = row({
      id: "22222222-2222-4222-8222-222222222222",
      retailer_id: "billa",
      internal_leaflet_key: "billa-weekly",
      source_url: "https://www.billa.cz/akcni-letaky",
      storage_path: "billa/current.pdf",
      created_at: "2026-09-02T08:00:00Z",
    });

    expect(resolveActiveLeaflets([row(), second], TODAY, 1)).toHaveLength(1);
    expect(resolveActiveLeaflets([row(), second], TODAY, 0)).toEqual([]);
    expect(resolveActiveLeaflets([row(), second], TODAY, -1)).toEqual([]);
  });
});
