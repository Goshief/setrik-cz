import { describe, expect, it } from "vitest";
import {
  ACTIVE_LEAFLET_HOME_LIMIT,
  LEAFLET_CATALOG_PATH,
  buildLeafletTitle,
  inferLeafletMimeKind,
  isFailedLeafletProcessing,
  isLeafletDocumentId,
  leafletCoverApiPath,
  leafletDetailPath,
  leafletDedupeKey,
  leafletFileApiPath,
  looksLikeOfferPriceLabel,
  parseActiveLeafletDocument,
  resolveActiveLeaflets,
  selectRenderableHomeLeaflets,
  toPublicActiveLeaflet,
} from "./activeLeaflet";

const today = "2026-09-04";

const INTERNAL_KEYS = [
  "storagePath",
  "storage_path",
  "storageBucket",
  "storage_bucket",
  "processingStatus",
  "processing_status",
  "internalLeafletKey",
  "internal_leaflet_key",
  "import_id",
  "importId",
  "createdAt",
  "created_at",
  "filename",
] as const;

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    retailer_id: "lidl",
    source_url: "https://www.lidl.cz/letaky/aktualni.pdf",
    internal_leaflet_key: "lidl-2026-w36",
    valid_from: "2026-09-01",
    valid_to: "2026-09-07",
    created_at: "2026-09-01T08:00:00Z",
    storage_bucket: "leaflets",
    storage_path: "lidl/2026-w36.pdf",
    page_count: 12,
    filename: "lidl-zari.pdf",
    processing_status: "ready",
    ...overrides,
  };
}

function idsOf(rows: unknown[]) {
  return resolveActiveLeaflets(rows, today).map((doc) => doc.id);
}

describe("ActiveLeaflet public DTO", () => {
  it("maps leaflet_documents into public /letaky fields without storage internals", () => {
    const doc = parseActiveLeafletDocument(row());
    expect(doc?.id).toBe("11111111-1111-4111-8111-111111111111");
    expect(doc?.retailerName).toBe("Lidl");
    expect(doc?.storagePath).toBe("lidl/2026-w36.pdf");
    expect(doc?.mimeKind).toBe("pdf");

    const pub = toPublicActiveLeaflet(doc!);
    expect(pub).toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      retailerId: "lidl",
      retailerName: "Lidl",
      title: "lidl zari",
      validFrom: "2026-09-01",
      validTo: "2026-09-07",
      validLabel: "01.09.2026–07.09.2026",
      pageCount: 12,
      coverHref: "/api/letaky/11111111-1111-4111-8111-111111111111/cover",
      href: "/letaky/11111111-1111-4111-8111-111111111111",
      sourceUrl: "https://www.lidl.cz/letaky/aktualni.pdf",
      mimeKind: "pdf",
      hasStoredDocument: true,
    });
    expect(Object.keys(pub).sort()).toEqual([
      "coverHref",
      "hasStoredDocument",
      "href",
      "id",
      "mimeKind",
      "pageCount",
      "retailerId",
      "retailerName",
      "sourceUrl",
      "title",
      "validFrom",
      "validLabel",
      "validTo",
    ]);
    for (const key of INTERNAL_KEYS) {
      expect(pub).not.toHaveProperty(key);
    }
    const json = JSON.stringify(pub);
    expect(json).not.toContain("storage_path");
    expect(json).not.toContain("storage_bucket");
    expect(json).not.toContain("processing_status");
    expect(json).not.toContain("internal_leaflet_key");
    expect(json).not.toContain("import_id");
    expect(json).not.toContain("lidl/2026-w36.pdf");
  });

  it("points homepage and catalog cards at the cover API for stored PDFs and images", () => {
    const pdf = parseActiveLeafletDocument(row());
    expect(pdf?.mimeKind).toBe("pdf");
    expect(toPublicActiveLeaflet(pdf!).coverHref).toBe(
      leafletCoverApiPath(pdf!.id),
    );

    const image = parseActiveLeafletDocument(
      row({
        filename: "cover.webp",
        storage_path: "lidl/cover.webp",
      }),
    );
    expect(toPublicActiveLeaflet(image!).coverHref).toBe(
      leafletCoverApiPath(image!.id),
    );

    const missingStorage = parseActiveLeafletDocument(
      row({ storage_bucket: null, storage_path: null }),
    );
    expect(toPublicActiveLeaflet(missingStorage!).coverHref).toBeNull();
    expect(inferLeafletMimeKind("letak.pdf", null, null)).toBe("pdf");
  });
});

describe("ActiveLeaflet resolver", () => {
  it("keeps a currently valid ready document (inclusive today bounds)", () => {
    const mid = row({
      id: "11111111-1111-4111-8111-111111111111",
      internal_leaflet_key: "mid",
    });
    const startsToday = row({
      id: "22222222-2222-4222-8222-222222222222",
      retailer_id: "albert",
      internal_leaflet_key: "starts",
      storage_path: "albert/starts.pdf",
      valid_from: today,
      valid_to: "2026-09-10",
    });
    const endsToday = row({
      id: "33333333-3333-4333-8333-333333333333",
      retailer_id: "penny",
      internal_leaflet_key: "ends",
      storage_path: "penny/ends.pdf",
      valid_from: "2026-09-01",
      valid_to: today,
    });
    const resolved = resolveActiveLeaflets([mid, startsToday, endsToday], today);
    expect(resolved).toHaveLength(3);
    expect(resolved.map((item) => item.id).sort()).toEqual([
      "11111111-1111-4111-8111-111111111111",
      "22222222-2222-4222-8222-222222222222",
      "33333333-3333-4333-8333-333333333333",
    ]);
    expect(
      resolved.every((doc) => doc.validFrom <= today && doc.validTo >= today),
    ).toBe(true);
  });

  it("drops expired documents (valid_to before today)", () => {
    const expired = row({
      valid_from: "2026-08-25",
      valid_to: "2026-09-03",
    });
    expect(idsOf([expired])).toEqual([]);
    expect(parseActiveLeafletDocument(expired)?.validTo).toBe("2026-09-03");
  });

  it("drops future documents (valid_from after today)", () => {
    const future = row({
      valid_from: "2026-09-05",
      valid_to: "2026-09-16",
    });
    expect(idsOf([future])).toEqual([]);
    expect(parseActiveLeafletDocument(future)?.validFrom).toBe("2026-09-05");
  });

  it("drops rows with missing or unparseable validity", () => {
    const missingFrom = row({ valid_from: null });
    const missingTo = row({
      id: "22222222-2222-4222-8222-222222222222",
      valid_to: "",
    });
    const invalid = row({
      id: "33333333-3333-4333-8333-333333333333",
      valid_from: "soon",
      valid_to: "later",
    });
    expect(parseActiveLeafletDocument(missingFrom)).toBeNull();
    expect(parseActiveLeafletDocument(missingTo)).toBeNull();
    expect(parseActiveLeafletDocument(invalid)).toBeNull();
    expect(idsOf([missingFrom, missingTo, invalid, row()])).toEqual([
      "11111111-1111-4111-8111-111111111111",
    ]);
  });

  it("drops failed, error, rejected, cancelled and canceled processing states", () => {
    const statuses = ["failed", "error", "rejected", "cancelled", "canceled", " ERROR ", "Cancelled"];
    for (const status of statuses) {
      expect(isFailedLeafletProcessing(status)).toBe(true);
      expect(
        idsOf([
          row({
            id: "aaaaaaaa-bbbb-4ccc-8ddd-000000000001",
            processing_status: status,
            internal_leaflet_key: status,
          }),
        ]),
      ).toEqual([]);
    }
    expect(isFailedLeafletProcessing("ready")).toBe(false);
    expect(isFailedLeafletProcessing(null)).toBe(false);
    expect(
      idsOf([
        row({ processing_status: "ready" }),
        row({
          id: "22222222-2222-4222-8222-222222222222",
          processing_status: "pending",
          retailer_id: "albert",
          internal_leaflet_key: "pending",
          storage_path: "albert/pending.pdf",
        }),
      ]),
    ).toHaveLength(2);
  });

  it("deduplicates the same retailer, period and source and keeps the newest", () => {
    const older = row({
      id: "11111111-1111-4111-8111-111111111111",
      created_at: "2026-09-01T08:00:00Z",
    });
    const newer = row({
      id: "22222222-2222-4222-8222-222222222222",
      created_at: "2026-09-02T08:00:00Z",
    });
    const otherStore = row({
      id: "33333333-3333-4333-8333-333333333333",
      retailer_id: "albert",
      internal_leaflet_key: "albert-2026-w36",
      storage_path: "albert/2026-w36.pdf",
    });
    const resolved = resolveActiveLeaflets([older, newer, otherStore], today);
    expect(resolved).toHaveLength(2);
    expect(resolved[0]?.id).toBe("22222222-2222-4222-8222-222222222222");
    expect(resolved.map((item) => item.retailerId).sort()).toEqual([
      "albert",
      "lidl",
    ]);
    expect(leafletDedupeKey(resolved[0]!)).toContain("lidl");
  });

  it("dedupes by sourceUrl then storagePath when internal_leaflet_key is missing", () => {
    const olderUrl = row({
      id: "11111111-1111-4111-8111-111111111111",
      internal_leaflet_key: null,
      created_at: "2026-09-01T08:00:00Z",
    });
    const newerUrl = row({
      id: "22222222-2222-4222-8222-222222222222",
      internal_leaflet_key: null,
      created_at: "2026-09-02T08:00:00Z",
    });
    const olderPath = row({
      id: "33333333-3333-4333-8333-333333333333",
      retailer_id: "penny",
      internal_leaflet_key: null,
      source_url: null,
      storage_path: "penny/w36.pdf",
      created_at: "2026-09-01T08:00:00Z",
    });
    const newerPath = row({
      id: "44444444-4444-4444-8444-444444444444",
      retailer_id: "penny",
      internal_leaflet_key: null,
      source_url: null,
      storage_path: "penny/w36.pdf",
      created_at: "2026-09-03T08:00:00Z",
    });
    const resolved = resolveActiveLeaflets(
      [olderUrl, newerUrl, olderPath, newerPath],
      today,
    );
    expect(resolved.map((item) => item.id)).toEqual([
      "44444444-4444-4444-8444-444444444444",
      "22222222-2222-4222-8222-222222222222",
    ]);
  });

  it("keeps an older valid duplicate when the newest copy failed processing", () => {
    const olderReady = row({
      id: "11111111-1111-4111-8111-111111111111",
      created_at: "2026-09-01T08:00:00Z",
      processing_status: "ready",
    });
    const newerFailed = row({
      id: "22222222-2222-4222-8222-222222222222",
      created_at: "2026-09-03T08:00:00Z",
      processing_status: "failed",
    });
    expect(idsOf([newerFailed, olderReady])).toEqual([
      "11111111-1111-4111-8111-111111111111",
    ]);
  });

  it("sorts remaining leaflets newest-first by created_at", () => {
    const first = row({
      id: "11111111-1111-4111-8111-111111111111",
      created_at: "2026-09-01T08:00:00Z",
      internal_leaflet_key: "a",
      storage_path: "lidl/a.pdf",
    });
    const second = row({
      id: "22222222-2222-4222-8222-222222222222",
      created_at: "2026-09-03T08:00:00Z",
      internal_leaflet_key: "b",
      storage_path: "lidl/b.pdf",
    });
    const resolved = resolveActiveLeaflets([first, second], today);
    expect(resolved.map((item) => item.id)).toEqual([
      "22222222-2222-4222-8222-222222222222",
      "11111111-1111-4111-8111-111111111111",
    ]);
  });

  it("caps the homepage selection at 8 documents", () => {
    const rows = Array.from({ length: 12 }, (_, index) =>
      row({
        id: `aaaaaaaa-bbbb-4ccc-8ddd-${String(index).padStart(12, "0")}`,
        internal_leaflet_key: `lidl-${index}`,
        storage_path: `lidl/${index}.pdf`,
      }),
    );
    expect(resolveActiveLeaflets(rows, today, ACTIVE_LEAFLET_HOME_LIMIT)).toHaveLength(
      8,
    );
  });

  it("builds routes to leaflet detail, not /akce or /nabidky", () => {
    expect(LEAFLET_CATALOG_PATH).toBe("/letaky");
    expect(leafletDetailPath("11111111-1111-4111-8111-111111111111")).toBe(
      "/letaky/11111111-1111-4111-8111-111111111111",
    );
    expect(leafletFileApiPath("11111111-1111-4111-8111-111111111111")).toContain(
      "/api/letaky/",
    );
    expect(isLeafletDocumentId("11111111-1111-4111-8111-111111111111")).toBe(
      true,
    );
    expect(isLeafletDocumentId("42")).toBe(false);
    expect(buildLeafletTitle("Lidl", null, "2026-09-01", "2026-09-07")).toContain(
      "Lidl",
    );
  });

  it("never selects product-offer cards that belong on /nabidky", () => {
    const real = toPublicActiveLeaflet(parseActiveLeafletDocument(row())!);
    const screenshotOffer = {
      id: "515",
      retailerId: "globus",
      retailerName: "globus",
      title: "Sušenky Opavia",
      validFrom: "2026-05-18",
      validTo: "2026-10-10",
      validLabel: "25,4 Kč",
      href: "/nabidky/susenky-opavia-350-g-globus-515",
      coverHref: null,
      sourceUrl: null,
      pageCount: null,
      mimeKind: "unknown" as const,
      hasStoredDocument: false,
    };
    const pricedLeafletShape = {
      ...real,
      validLabel: "34,9 Kč",
      title: "Mražená zelenina",
    };
    const selected = selectRenderableHomeLeaflets([
      screenshotOffer,
      pricedLeafletShape,
      real,
    ]);
    expect(looksLikeOfferPriceLabel("25,4 Kč")).toBe(true);
    expect(looksLikeOfferPriceLabel(real.validLabel)).toBe(false);
    expect(selected).toEqual([real]);
    expect(JSON.stringify(selected)).not.toContain("/nabidky/");
    expect(JSON.stringify(selected)).not.toMatch(/\d+(?:[.,]\d+)?\s*Kč/);
  });
});
