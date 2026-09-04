import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const loadActiveLeaflets = vi.fn();

vi.mock("@/lib/loadActiveLeaflets", () => ({
  loadActiveLeaflets: (...args: unknown[]) => loadActiveLeaflets(...args),
}));

const leaflet = {
  id: "11111111-1111-4111-8111-111111111111",
  retailerId: "lidl",
  retailerName: "Lidl",
  title: "Lidl: akční leták",
  validFrom: "2026-09-01",
  validTo: "2026-09-07",
  validLabel: "01.09.2026–07.09.2026",
  href: "/letaky/11111111-1111-4111-8111-111111111111",
  coverHref: null,
  sourceUrl: "https://www.lidl.cz/letak.pdf",
  pageCount: 12,
  mimeKind: "pdf",
  hasStoredDocument: true,
};

describe("GET /api/letaky", () => {
  beforeEach(() => {
    loadActiveLeaflets.mockReset();
  });

  afterEach(() => {
    vi.resetModules();
  });

  it("returns current leaflet documents with a tens-of-minutes cache", async () => {
    loadActiveLeaflets.mockResolvedValue({
      kind: "ok",
      documents: [],
      leaflets: [leaflet],
    });
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/letaky"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.unavailable).toBe(false);
    expect(body.leaflets).toHaveLength(1);
    expect(body.leaflets[0]?.href).toBe(
      "/letaky/11111111-1111-4111-8111-111111111111",
    );
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=900");
  });

  it("strips offer-shaped cards so the leaflets API cannot return /nabidky prices", async () => {
    loadActiveLeaflets.mockResolvedValue({
      kind: "ok",
      documents: [],
      leaflets: [
        leaflet,
        {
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
        },
      ],
    });
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/letaky"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.leaflets).toHaveLength(1);
    expect(body.leaflets[0]?.href).toBe(leaflet.href);
    expect(JSON.stringify(body)).not.toContain("/nabidky/");
    expect(JSON.stringify(body)).not.toMatch(/\d+(?:[.,]\d+)?\s*Kč/);
  });

  it("does not cache an outage as a fake Lidl/Kaufland catalog", async () => {
    loadActiveLeaflets.mockResolvedValue({
      kind: "unavailable",
      error: "timeout",
    });
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/letaky"));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.unavailable).toBe(true);
    expect(body.leaflets).toEqual([]);
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=10");
  });
});
