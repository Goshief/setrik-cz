import { beforeEach, describe, expect, it, vi } from "vitest";

const loadLeafletAkceOffersPage = vi.fn();

vi.mock("@/lib/akceLeafletOnly", () => ({
  loadLeafletAkceOffersPage: (...args: unknown[]) =>
    loadLeafletAkceOffersPage(...args),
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
    loadLeafletAkceOffersPage.mockReset();
  });

  it("returns the paginated leaflet-only catalog for a client refresh", async () => {
    loadLeafletAkceOffersPage.mockResolvedValue({
      offers: [{ id: "42", extracted_name: "Máslo", source_type: "leaflet" }],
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

    expect(loadLeafletAkceOffersPage).toHaveBeenCalledWith(
      expect.objectContaining({ store: "lidl", page: 1 }),
    );
    expect(response.status).toBe(200);
    expect(body.unavailable).toBe(false);
    expect(body.result.offers).toHaveLength(1);
    expect(body.result.offers[0]?.source_type).toBe("leaflet");
    expect(body.productCardsByOfferId["42"]?.name).toBe("Karta 0");
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=60");
  });

  it("does not cache an outage as a valid empty catalog", async () => {
    loadLeafletAkceOffersPage.mockRejectedValue(new Error("akce timeout"));

    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/akce/offers"));
    const body = await response.json();

    expect(body.unavailable).toBe(true);
    expect(body.result).toBeNull();
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=10");
  });
});
