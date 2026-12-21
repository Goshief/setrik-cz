import { beforeEach, describe, expect, it, vi } from "vitest";

const loadDemoAkceOffersPage = vi.fn();

vi.mock("@/lib/akceLeafletOnly", () => ({
  loadDemoAkceOffersPage: (...args: unknown[]) =>
    loadDemoAkceOffersPage(...args),
}));

vi.mock("@/lib/mapOfferToProductCard", () => ({
  mapOfferRowToProductCard: (offer: { id: string }, index: number) => ({
    id: offer.id,
    name: `Karta ${index}`,
    store: "Lidl",
    currentPrice: 10,
  }),
}));

describe("GET /api/akce/offers", () => {
  beforeEach(() => {
    loadDemoAkceOffersPage.mockReset();
  });

  it("returns the paginated leaflet-only catalog for a client refresh", async () => {
    loadDemoAkceOffersPage.mockResolvedValue({
      offers: [{ id: "42", extracted_name: "Máslo", source_type: "leaflet", import_id: 998, review_reason: "audit" }],
      total: 1,
      page: 1,
      totalPages: 1,
      pageSize: 24,
      dataAsOfYmd: "2026-09-04",
      statusDateYmd: "2026-09-04",
      facets: { stores: [], categories: [], promos: [] },
      searchSuggestions: [],
    });

    const { GET } = await import("./route");
    const response = await GET(
      new Request("https://setrik.cz/api/akce/offers?store=lidl"),
    );
    const body = await response.json();

    expect(loadDemoAkceOffersPage).toHaveBeenCalledWith(
      expect.objectContaining({ store: "lidl", page: 1 }),
    );
    expect(response.status).toBe(200);
    expect(body.unavailable).toBe(false);
    expect(body.result.offers).toHaveLength(1);
    expect(body.result.offers[0]?.source_type).toBe("leaflet");
    expect(body.result.offers[0]).not.toHaveProperty("import_id");
    expect(body.result.offers[0]).not.toHaveProperty("review_reason");
    expect(body.productCardsByOfferId["42"]?.name).toBe("Karta 0");
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=60");
  });

  it("rejects deep catalog pagination before reading database", async () => {
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/akce/offers?page=999"));
    expect(response.status).toBe(416);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(loadDemoAkceOffersPage).not.toHaveBeenCalled();
  });

  it("bounds result rows to 24 even if the loader regresses", async () => {
    loadDemoAkceOffersPage.mockResolvedValue({
      offers: Array.from({ length: 100 }, (_, i) => ({ id: String(i + 1), source_type: "leaflet", import_id: 21 })),
      total: 100, page: 1, totalPages: 5, pageSize: 24,
      dataAsOfYmd: "2026-09-21", statusDateYmd: "2026-09-21",
      facets: { stores: [], categories: [], promos: [] }, searchSuggestions: [],
    });
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/akce/offers"));
    const body = await response.json();
    expect(body.result.offers).toHaveLength(24);
    expect(body.result.offers[0]).not.toHaveProperty("import_id");
  });

  it("does not cache an outage as a valid empty catalog", async () => {
    loadDemoAkceOffersPage.mockRejectedValue(new Error("akce timeout"));

    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/akce/offers"));
    const body = await response.json();

    expect(body.unavailable).toBe(true);
    expect(body.result).toBeNull();
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=10");
  });
});

it("isolates incomplete Akce responses and reuses only complete default pages", async () => {
  const { GET } = await import("./route");
  const rows = { offers: [{ id: "42", extracted_name: "Máslo", source_type: "leaflet" }], total: 1 };
  let saved: Response | undefined;
  const put = vi.fn(async (_key: string, value: Response) => { saved = value; });
  vi.stubGlobal("caches", { default: { match: async () => saved?.clone(), put } });
  try {
    loadDemoAkceOffersPage.mockReset().mockResolvedValueOnce({ ...rows, partial: true }).mockResolvedValue(rows);
    const request = new Request("https://setrik.cz/api/akce/offers");
    const partial = await GET(request);
    expect(partial.headers.get("X-Akce-Partial")).toBe("1");
    expect(put).not.toHaveBeenCalled();
    const full = await GET(request);
    expect(put).toHaveBeenCalledTimes(1);
    expect(await (await GET(request)).json()).toEqual(await full.json());
    expect(loadDemoAkceOffersPage).toHaveBeenCalledTimes(2);
    await GET(new Request(request.url + "?store=lidl"));
    expect(loadDemoAkceOffersPage).toHaveBeenCalledTimes(3);
  } finally { vi.unstubAllGlobals(); }
});
