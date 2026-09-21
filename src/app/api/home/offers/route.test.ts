import { beforeEach, describe, expect, it, vi } from "vitest";

const loadHomeOffersFeed = vi.fn();
const getDatedRecoveryHomeOffers = vi.fn();
const resolveContentEntriesWithStatus = vi.fn();
const fetchActiveHomepageSponsoredCampaigns = vi.fn();


vi.mock("@/lib/offersDatedRecovery", () => ({
  OFFERS_SNAPSHOT_AS_OF: "2026-09-20",
  getDatedRecoveryHomeOffers: (...args: unknown[]) => getDatedRecoveryHomeOffers(...args),
}));

vi.mock("@/lib/content", () => ({ resolveContentEntriesWithStatus: (...args: unknown[]) => resolveContentEntriesWithStatus(...args) }));
vi.mock("@/lib/homepage/sponsored/sponsoredEligibility", () => ({
  fetchActiveHomepageSponsoredCampaigns: (...args: unknown[]) => fetchActiveHomepageSponsoredCampaigns(...args),
  resolveCampaignForOffer: () => null,
}));

vi.mock("@/lib/loadHomeOffersFeed", () => ({
  loadHomeOffersFeed: (...args: unknown[]) => loadHomeOffersFeed(...args),
}));

vi.mock("@/lib/mapOfferToProductCard", () => ({
  mapOfferRowToProductCard: (offer: { id: string }, index: number) => ({
    id: offer.id,
    name: `Karta ${index}`,
    store: "Lidl",
    currentPrice: 10,
  }),
}));

describe("GET /api/home/offers", () => {
  beforeEach(() => {
    loadHomeOffersFeed.mockReset();
    getDatedRecoveryHomeOffers.mockReset();
    getDatedRecoveryHomeOffers.mockReturnValue([]);
    resolveContentEntriesWithStatus.mockResolvedValue({ unavailable: false, entries: {} });
    fetchActiveHomepageSponsoredCampaigns.mockResolvedValue([]);
  });

  it("returns the bounded homepage feed for a client refresh", async () => {
    loadHomeOffersFeed.mockResolvedValue({
      offers: [
        {
          id: "42",
          store_id: "lidl",
          extracted_name: "Máslo",
          normalized_name: "maslo",
          price_total: 39.9,
          brand: null,
          category: null,
          unit_price_value: null,
          unit_price_unit: null,
          review_status: "published",
          review_reason: "internal note must not be exposed",
          import_id: 765,
          price_anomaly_reason_json: { secret: "audit" },
        },
      ],
      feedMetrics: null,
      errorMessage: "",
      errorDetail: "",
      unavailable: false,
    });

    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/home/offers"));
    const body = await response.json();

    expect(loadHomeOffersFeed).toHaveBeenCalledWith("", "date_desc", "home");
    expect(response.status).toBe(200);
    expect(body.unavailable).toBe(false);
    expect(body.offers).toHaveLength(1);
    expect(body.offers[0]?.extracted_name).toBe("Máslo");
    expect(body.offers[0]).not.toHaveProperty("review_reason");
    expect(body.offers[0]).not.toHaveProperty("import_id");
    expect(body.offers[0]).not.toHaveProperty("price_anomaly_reason_json");
    expect(body.productCardsByOfferId["42"]?.name).toBe("Karta 0");
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=60");
  });

  it("never sends more than 40 public rows", async () => {
    loadHomeOffersFeed.mockResolvedValue({
      offers: Array.from({ length: 100 }, (_, i) => ({ id: String(i + 1), extracted_name: "Test", import_id: 42 })),
      unavailable: false, errorMessage: "", errorDetail: "", feedMetrics: null,
    });
    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/home/offers"));
    const body = await response.json();
    expect(body.offers).toHaveLength(40);
    expect(Object.keys(body.productCardsByOfferId)).toHaveLength(40);
    expect(body.offers[0]).not.toHaveProperty("import_id");
  });

  it("does not cache an outage as a valid empty catalog", async () => {
    loadHomeOffersFeed.mockResolvedValue({
      offers: [],
      feedMetrics: null,
      errorMessage: "Nepodařilo se načíst nabídky. Zkuste to prosím znovu.",
      errorDetail: "",
      unavailable: true,
    });

    const { GET } = await import("./route");
    const response = await GET(new Request("https://setrik.cz/api/home/offers"));
    const body = await response.json();

    expect(body.unavailable).toBe(true);
    expect(body.offers).toEqual([]);
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=10");
  });
});
