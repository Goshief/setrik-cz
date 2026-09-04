import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActiveLeaflet, ActiveLeafletDocument } from "@/lib/activeLeaflet";

const loadActiveLeafletById = vi.fn();
const resolveLeafletCoverUrl = vi.fn();

vi.mock("@/lib/loadActiveLeaflets", () => ({
  loadActiveLeafletById: (...args: unknown[]) => loadActiveLeafletById(...args),
}));

vi.mock("@/lib/leafletDocumentAccess", () => ({
  resolveLeafletCoverUrl: (...args: unknown[]) => resolveLeafletCoverUrl(...args),
}));

const LEAFLET_ID = "11111111-1111-4111-8111-111111111111";
const SIGNED_COVER =
  "https://example.supabase.co/storage/v1/object/sign/leaflets/lidl/2026-w36.webp?token=cover";

const document: ActiveLeafletDocument = {
  id: LEAFLET_ID,
  retailerId: "lidl",
  retailerName: "Lidl",
  title: "Lidl: akční leták",
  validFrom: "2026-09-01",
  validTo: "2026-09-07",
  sourceUrl: "https://www.lidl.cz/letak.pdf",
  internalLeafletKey: "lidl-2026-w36",
  createdAt: "2026-09-01T08:00:00Z",
  storageBucket: "leaflets",
  storagePath: "lidl/2026-w36.pdf",
  pageCount: 8,
  filename: "lidl.pdf",
  processingStatus: "ready",
  mimeKind: "pdf",
};

const leaflet: ActiveLeaflet = {
  id: LEAFLET_ID,
  retailerId: "lidl",
  retailerName: "Lidl",
  title: "Lidl: akční leták",
  validFrom: "2026-09-01",
  validTo: "2026-09-07",
  validLabel: "01.09.2026–07.09.2026",
  href: `/letaky/${LEAFLET_ID}`,
  coverHref: `/api/letaky/${LEAFLET_ID}/cover`,
  sourceUrl: "https://www.lidl.cz/letak.pdf",
  pageCount: 8,
  mimeKind: "pdf",
  hasStoredDocument: true,
};

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function getCover(id: string) {
  const { GET } = await import("./route");
  return GET(new Request(`https://setrik.cz/api/letaky/${id}/cover`), context(id));
}

describe("GET /api/letaky/[id]/cover", () => {
  beforeEach(() => {
    loadActiveLeafletById.mockReset();
    resolveLeafletCoverUrl.mockReset();
  });

  afterEach(() => {
    vi.resetModules();
  });

  it("vrátí 404 pro neplatné UUID", async () => {
    const response = await getCover("not-a-uuid");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_found" });
    expect(loadActiveLeafletById).not.toHaveBeenCalled();
  });

  it("přesměruje 302 na podepsaný cover a neukládá cache", async () => {
    loadActiveLeafletById.mockResolvedValue({
      kind: "ok",
      document,
      leaflet,
    });
    resolveLeafletCoverUrl.mockResolvedValue(SIGNED_COVER);

    const response = await getCover(LEAFLET_ID);

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(SIGNED_COVER);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("vrátí 404, když cover kandidát chybí nebo podpis selže", async () => {
    loadActiveLeafletById.mockResolvedValue({
      kind: "ok",
      document,
      leaflet,
    });
    resolveLeafletCoverUrl.mockResolvedValue(null);

    const response = await getCover(LEAFLET_ID);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "missing_cover" });
  });
});
