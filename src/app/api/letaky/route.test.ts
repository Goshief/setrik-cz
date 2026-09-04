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
  mimeKind: "pdf" as const,
  hasStoredDocument: true,
};

const secondLeaflet = {
  ...leaflet,
  id: "22222222-2222-4222-8222-222222222222",
  retailerId: "kaufland",
  retailerName: "Kaufland",
  title: "Kaufland: akční leták",
  href: "/letaky/22222222-2222-4222-8222-222222222222",
  sourceUrl: "https://www.kaufland.cz/letak.pdf",
};

function okResult(leaflets: unknown[]) {
  return { kind: "ok" as const, documents: [], leaflets };
}

describe("GET /api/letaky", () => {
  beforeEach(() => {
    loadActiveLeaflets.mockReset();
  });

  afterEach(() => {
    vi.resetModules();
  });

  it("returns 200 live ActiveLeaflet documents with a tens-of-minutes cache", async () => {
    loadActiveLeaflets.mockResolvedValue(okResult([leaflet]));
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/letaky"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.unavailable).toBe(false);
    expect(body.leaflets).toHaveLength(1);
    expect(body.leaflets[0]).toMatchObject({
      id: leaflet.id,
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
    });
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=900");
  });

  it("returns 200 empty catalog without treating it as an outage", async () => {
    loadActiveLeaflets.mockResolvedValue(okResult([]));
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/letaky"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.unavailable).toBe(false);
    expect(body.leaflets).toEqual([]);
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=10");
  });

  it("ignores invalid limit and applies a valid homepage limit", async () => {
    loadActiveLeaflets.mockResolvedValue(okResult([leaflet, secondLeaflet]));
    const { GET } = await import("./route");

    for (const url of [
      "https://setrik.cz/api/letaky",
      "https://setrik.cz/api/letaky?limit=abc",
      "https://setrik.cz/api/letaky?limit=-3",
      "https://setrik.cz/api/letaky?limit=0",
    ]) {
      const response = await GET(new Request(url));
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(body.leaflets).toHaveLength(2);
    }

    const limited = await GET(
      new Request("https://setrik.cz/api/letaky?limit=8"),
    );
    expect(limited.status).toBe(200);
    expect((await limited.json()).leaflets).toHaveLength(2);

    const one = await GET(new Request("https://setrik.cz/api/letaky?limit=1"));
    const oneBody = await one.json();
    expect(one.status).toBe(200);
    expect(oneBody.leaflets).toHaveLength(1);
    expect(oneBody.leaflets[0]?.id).toBe(leaflet.id);
  });

  it("returns 503 when the backend is unavailable without leaking internals", async () => {
    loadActiveLeaflets.mockResolvedValue({
      kind: "unavailable",
      error: "timeout SUPABASE_SERVICE_ROLE_KEY service role",
    });
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/letaky"));
    const body = await response.json();
    const serialized = JSON.stringify(body);

    expect(response.status).toBe(503);
    expect(body.unavailable).toBe(true);
    expect(body.leaflets).toEqual([]);
    expect(body).not.toHaveProperty("error");
    expect(serialized).not.toContain("timeout");
    expect(serialized).not.toContain("SUPABASE_SERVICE");
    expect(serialized).not.toContain("service role");
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=10");
  });

  it("returns 503 when loadActiveLeaflets throws", async () => {
    loadActiveLeaflets.mockRejectedValue(
      new Error("signed url failed SUPABASE_SERVICE_ROLE_KEY"),
    );
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/letaky"));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toEqual({ leaflets: [], unavailable: true });
    expect(JSON.stringify(body)).not.toContain("SUPABASE_SERVICE");
  });

  it("does not leak internal storage or service-role fields in the payload", async () => {
    loadActiveLeaflets.mockResolvedValue(
      okResult([
        {
          ...leaflet,
          storage_path: "lidl/2026-w36.pdf",
          storage_bucket: "leaflets",
          storagePath: "lidl/2026-w36.pdf",
          storageBucket: "leaflets",
          internalLeafletKey: "lidl-2026-w36",
          SUPABASE_SERVICE_ROLE_KEY: "must-not-leak",
        },
      ]),
    );
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/letaky"));
    const body = await response.json();
    const serialized = JSON.stringify(body);

    expect(response.status).toBe(200);
    expect(body.leaflets).toHaveLength(1);
    expect(body.leaflets[0]).not.toHaveProperty("storage_path");
    expect(body.leaflets[0]).not.toHaveProperty("storage_bucket");
    expect(body.leaflets[0]).not.toHaveProperty("storagePath");
    expect(body.leaflets[0]).not.toHaveProperty("storageBucket");
    expect(serialized).not.toContain("storage_path");
    expect(serialized).not.toContain("storage_bucket");
    expect(serialized).not.toContain("service role");
    expect(serialized).not.toContain("SUPABASE_SERVICE");
    expect(serialized).not.toContain("must-not-leak");
    expect(serialized).not.toContain("lidl/2026-w36.pdf");
  });

  it("strips offer-shaped cards so the leaflets API cannot return /nabidky prices", async () => {
    loadActiveLeaflets.mockResolvedValue(
      okResult([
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
      ]),
    );
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/letaky"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.leaflets).toHaveLength(1);
    expect(body.leaflets[0]?.href).toBe(leaflet.href);
    expect(JSON.stringify(body)).not.toContain("/nabidky/");
    expect(JSON.stringify(body)).not.toMatch(/\d+(?:[.,]\d+)?\s*Kč/);
  });
});
