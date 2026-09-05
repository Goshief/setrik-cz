import { describe, expect, it } from "vitest";
import {
  LEAFLET_NEW_WINDOW_MS,
  attachLeafletFreshness,
  isNewLeafletImport,
  leafletIsMarkedNew,
} from "./leafletNewness";
import type { ActiveLeaflet, ActiveLeafletDocument } from "./activeLeaflet";

const NOW = Date.parse("2026-09-05T12:00:00Z");

function leaflet(): ActiveLeaflet {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    retailerId: "billa",
    retailerName: "Billa",
    title: "Velký leták",
    validFrom: "2026-09-02",
    validTo: "2026-09-08",
    validLabel: "2. 9. 2026–8. 9. 2026",
    pageCount: 40,
    coverHref: "/api/letaky/11111111-1111-4111-8111-111111111111/cover",
    href: "/letaky/11111111-1111-4111-8111-111111111111",
    sourceUrl: null,
    mimeKind: "pdf",
    hasStoredDocument: true,
  };
}

function document(createdAt: string | null): Pick<ActiveLeafletDocument, "createdAt"> {
  return { createdAt };
}

describe("leaflet NEW badge", () => {
  it("marks only persisted documents from the last 48 hours as new", () => {
    expect(isNewLeafletImport("2026-09-05T11:00:00Z", NOW)).toBe(true);
    expect(isNewLeafletImport("2026-09-03T12:00:00Z", NOW)).toBe(true);
    expect(isNewLeafletImport("2026-09-03T11:59:59Z", NOW)).toBe(false);
    expect(LEAFLET_NEW_WINDOW_MS).toBe(48 * 60 * 60 * 1000);
  });

  it("never labels missing, invalid or future import timestamps as new", () => {
    expect(isNewLeafletImport(null, NOW)).toBe(false);
    expect(isNewLeafletImport("not-a-date", NOW)).toBe(false);
    expect(isNewLeafletImport("2026-09-05T12:00:01Z", NOW)).toBe(false);
  });

  it("attaches an explicit public isNew marker without exposing createdAt", () => {
    const fresh = attachLeafletFreshness(
      leaflet(),
      document("2026-09-05T10:00:00Z"),
      NOW,
    );
    const old = attachLeafletFreshness(
      leaflet(),
      document("2026-09-01T10:00:00Z"),
      NOW,
    );

    expect(fresh.isNew).toBe(true);
    expect(old.isNew).toBe(false);
    expect(leafletIsMarkedNew(fresh)).toBe(true);
    expect(leafletIsMarkedNew(old)).toBe(false);
    expect(fresh).not.toHaveProperty("createdAt");
  });
});
