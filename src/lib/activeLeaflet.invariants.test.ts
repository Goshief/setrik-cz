import { describe, expect, it } from "vitest";
import {
  ACTIVE_LEAFLET_HOME_LIMIT,
  LEAFLET_CATALOG_PATH,
  isCurrentlyValidLeaflet,
  leafletCoverApiPath,
  leafletDetailPath,
  leafletDedupeKey,
  parseActiveLeafletDocument,
  resolveActiveLeaflets,
  toPublicActiveLeaflet,
} from "./activeLeaflet";

const TODAY = "2026-09-04";

const PUBLIC_DTO_KEYS = [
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

function idsOf(rows: unknown[], today = TODAY) {
  return resolveActiveLeaflets(rows, today).map((doc) => doc.id);
}

describe("resolveActiveLeaflets public visibility invariants", () => {
  it("7. expired letáky (valid_to before today) are not publicly visible", () => {
    const expiredYesterday = row({
      valid_from: "2026-08-25",
      valid_to: "2026-09-03",
    });
    const expiredLastMonth = row({
      id: "22222222-2222-4222-8222-222222222222",
      retailer_id: "albert",
      internal_leaflet_key: "albert-expired",
      storage_path: "albert/expired.pdf",
      valid_from: "2026-08-01",
      valid_to: "2026-08-31",
    });

    expect(isCurrentlyValidLeaflet("2026-08-25", "2026-09-03", TODAY)).toBe(false);
    expect(idsOf([expiredYesterday, expiredLastMonth])).toEqual([]);
    expect(resolveActiveLeaflets([expiredYesterday, expiredLastMonth], TODAY)).toEqual([]);
  });

  it("8. future letáky (valid_from after today) are not visible before platnost", () => {
    const startsTomorrow = row({
      valid_from: "2026-09-05",
      valid_to: "2026-09-16",
    });
    const startsNextWeek = row({
      id: "22222222-2222-4222-8222-222222222222",
      retailer_id: "penny",
      internal_leaflet_key: "penny-future",
      storage_path: "penny/future.pdf",
      valid_from: "2026-09-08",
      valid_to: "2026-09-14",
    });

    expect(isCurrentlyValidLeaflet("2026-09-05", "2026-09-16", TODAY)).toBe(false);
    expect(idsOf([startsTomorrow, startsNextWeek])).toEqual([]);
    expect(resolveActiveLeaflets([startsTomorrow, startsNextWeek], TODAY)).toEqual([]);
  });

  it("9. duplicate letáky se nezobrazují — same retailer + period + source keeps newest", () => {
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
    expect(leafletDedupeKey(resolved[0]!)).toBe(leafletDedupeKey(parseActiveLeafletDocument(newer)!));
  });

  it("mix of expired, future, duplicates and one live document yields only the live unique row", () => {
    const live = row({
      id: "aaaaaaaa-bbbb-4ccc-8ddd-000000000001",
      created_at: "2026-09-02T10:00:00Z",
    });
    const liveDuplicateOlder = row({
      id: "aaaaaaaa-bbbb-4ccc-8ddd-000000000002",
      created_at: "2026-09-01T10:00:00Z",
    });
    const expired = row({
      id: "aaaaaaaa-bbbb-4ccc-8ddd-000000000003",
      retailer_id: "kaufland",
      internal_leaflet_key: "kaufland-old",
      storage_path: "kaufland/old.pdf",
      valid_from: "2026-08-01",
      valid_to: "2026-08-31",
    });
    const future = row({
      id: "aaaaaaaa-bbbb-4ccc-8ddd-000000000004",
      retailer_id: "billa",
      internal_leaflet_key: "billa-next",
      storage_path: "billa/next.pdf",
      valid_from: "2026-09-10",
      valid_to: "2026-09-16",
    });

    const resolved = resolveActiveLeaflets(
      [future, expired, liveDuplicateOlder, live],
      TODAY,
      ACTIVE_LEAFLET_HOME_LIMIT,
    );
    expect(resolved.map((doc) => doc.id)).toEqual(["aaaaaaaa-bbbb-4ccc-8ddd-000000000001"]);
    expect(resolved.every((doc) => doc.validFrom <= TODAY && doc.validTo >= TODAY)).toBe(true);
  });

  it("inclusive bounds: a leaflet that starts or ends today remains visible", () => {
    const startsToday = row({
      id: "22222222-2222-4222-8222-222222222222",
      retailer_id: "albert",
      internal_leaflet_key: "starts-today",
      storage_path: "albert/starts.pdf",
      valid_from: TODAY,
      valid_to: "2026-09-10",
    });
    const endsToday = row({
      id: "33333333-3333-4333-8333-333333333333",
      retailer_id: "penny",
      internal_leaflet_key: "ends-today",
      storage_path: "penny/ends.pdf",
      valid_from: "2026-09-01",
      valid_to: TODAY,
    });

    expect(isCurrentlyValidLeaflet(TODAY, "2026-09-10", TODAY)).toBe(true);
    expect(isCurrentlyValidLeaflet("2026-09-01", TODAY, TODAY)).toBe(true);
    expect(idsOf([startsToday, endsToday]).sort()).toEqual([
      "22222222-2222-4222-8222-222222222222",
      "33333333-3333-4333-8333-333333333333",
    ]);
  });
});

describe("ActiveLeaflet coverHref invariant", () => {
  it("10. stored documents expose coverHref as the cover API path or leave it null for an explicit card fallback — never /obchody or /nabidky", () => {
    const image = parseActiveLeafletDocument(
      row({
        filename: "cover.webp",
        storage_path: "lidl/cover.webp",
      }),
    );
    expect(image).not.toBeNull();
    const imagePub = toPublicActiveLeaflet(image!);
    expect(imagePub.hasStoredDocument).toBe(true);
    expect(imagePub.mimeKind).toBe("image");
    expect(imagePub.coverHref).toBe(leafletCoverApiPath(image!.id));
    expect(imagePub.coverHref).toBe(`/api/letaky/${image!.id}/cover`);
    expect(imagePub.href).toBe(leafletDetailPath(image!.id));
    expect(imagePub.href.startsWith(`${LEAFLET_CATALOG_PATH}/`)).toBe(true);
    expect(imagePub.href).not.toContain("/nabidky");
    expect(imagePub.href).not.toContain("/obchody");
    expect(imagePub).not.toHaveProperty("storagePath");
    expect(imagePub).not.toHaveProperty("storageBucket");

    const pdf = parseActiveLeafletDocument(row());
    expect(pdf).not.toBeNull();
    const pdfPub = toPublicActiveLeaflet(pdf!);
    expect(pdfPub.hasStoredDocument).toBe(true);
    expect(pdfPub.mimeKind).toBe("pdf");
    expect(pdfPub.href).toBe(`/letaky/${pdf!.id}`);
    if (pdfPub.coverHref) {
      expect(pdfPub.coverHref).toBe(leafletCoverApiPath(pdf!.id));
      expect(pdfPub.coverHref).toBe(`/api/letaky/${pdf!.id}/cover`);
    } else {
      expect(pdfPub.coverHref).toBeNull();
    }
    expect(JSON.stringify(pdfPub)).not.toContain("/obchody");
    expect(JSON.stringify(pdfPub)).not.toContain("/nabidky");

    const missingFile = parseActiveLeafletDocument(
      row({
        id: "44444444-4444-4444-8444-444444444444",
        storage_path: null,
        storage_bucket: null,
        filename: "external.pdf",
      }),
    );
    expect(missingFile).not.toBeNull();
    const missingPub = toPublicActiveLeaflet(missingFile!);
    expect(missingPub.hasStoredDocument).toBe(false);
    expect(missingPub.coverHref).toBeNull();
  });

  it("homepage/catalog DTO keys stay the public ActiveLeaflet contract", () => {
    const pub = toPublicActiveLeaflet(parseActiveLeafletDocument(row())!);
    expect(Object.keys(pub).sort()).toEqual([...PUBLIC_DTO_KEYS]);
  });
});
