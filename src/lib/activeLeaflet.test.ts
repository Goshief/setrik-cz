import { describe, expect, it } from "vitest";
import {
  ACTIVE_LEAFLET_HOME_LIMIT,
  LEAFLET_CATALOG_PATH,
  buildLeafletTitle,
  inferLeafletMimeKind,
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

describe("ActiveLeaflet resolver", () => {
  it("parses leaflet_documents fields into a public /letaky card", () => {
    const doc = parseActiveLeafletDocument(row());
    expect(doc?.id).toBe("11111111-1111-4111-8111-111111111111");
    expect(doc?.retailerName).toBe("Lidl");
    expect(doc?.mimeKind).toBe("pdf");
    const pub = toPublicActiveLeaflet(doc!);
    expect(pub.href).toBe(
      "/letaky/11111111-1111-4111-8111-111111111111",
    );
    expect(pub.validLabel).toBe("01.09.2026–07.09.2026");
    expect(pub.coverHref).toBeNull();
    expect(pub.hasStoredDocument).toBe(true);
    expect(pub.sourceUrl).toBe("https://www.lidl.cz/letaky/aktualni.pdf");
    expect(JSON.stringify(pub)).not.toContain("storage_path");
    expect(JSON.stringify(pub)).not.toContain("leaflets");
  });

  it("uses an image cover endpoint only for stored images, never product offers", () => {
    const image = parseActiveLeafletDocument(
      row({
        filename: "cover.webp",
        storage_path: "lidl/cover.webp",
      }),
    );
    expect(toPublicActiveLeaflet(image!).coverHref).toBe(
      leafletCoverApiPath(image!.id),
    );
    expect(inferLeafletMimeKind("letak.pdf", null, null)).toBe("pdf");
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

  it("drops expired, future and failed documents", () => {
    const resolved = resolveActiveLeaflets(
      [
        row({ valid_to: "2026-09-03" }),
        row({
          id: "22222222-2222-4222-8222-222222222222",
          valid_from: "2026-09-10",
          valid_to: "2026-09-16",
          internal_leaflet_key: "future",
        }),
        row({
          id: "33333333-3333-4333-8333-333333333333",
          processing_status: "failed",
          internal_leaflet_key: "failed",
        }),
        row({
          id: "44444444-4444-4444-8444-444444444444",
          internal_leaflet_key: "ok",
        }),
      ],
      today,
    );
    expect(resolved).toHaveLength(1);
    expect(resolved[0]?.id).toBe("44444444-4444-4444-8444-444444444444");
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
      mimeKind: "unknown",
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
