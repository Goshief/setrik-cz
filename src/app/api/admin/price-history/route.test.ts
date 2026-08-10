import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAdminApiMock = vi.fn();
const fetchOfferPriceHistoryAuditByOfferIdMock = vi.fn();

vi.mock("@/lib/admin-guard", () => ({
  requireAdminApi: requireAdminApiMock,
}));

vi.mock("@/lib/offerPriceHistory", () => ({
  fetchOfferPriceHistoryAuditByOfferId: fetchOfferPriceHistoryAuditByOfferIdMock,
}));

describe("/api/admin/price-history", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminApiMock.mockResolvedValue({ ok: true });
  });

  it("returns audit history for an admin request", async () => {
    fetchOfferPriceHistoryAuditByOfferIdMock.mockResolvedValue({
      entityKey: "family-mleko",
      entityType: "product_family_key",
      storeId: "tesco",
      snapshots: [
        {
          offersRawId: "1",
          importId: "import-1",
          storeId: "tesco",
          entityKey: "family-mleko",
          entityType: "product_family_key",
          capturedAt: "2026-04-20T10:00:00.000Z",
          currency: "CZK",
          trackedPrice: 100,
          metric: "effective_price",
        },
      ],
      trend: {
        direction: "none",
        label: "Historie cen se teprve sbira",
        currentPrice: 100,
        previousPrice: null,
        deltaAmount: null,
        deltaPercent: null,
        snapshotCount: 1,
        distinctPriceCount: 1,
        metric: "effective_price",
        lastCapturedAt: "2026-04-20T10:00:00.000Z",
        lastChangeAt: null,
      },
    });

    const { GET } = await import("./route");
    const response = await GET(
      new Request("http://localhost:3000/api/admin/price-history?offerId=123"),
    );
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(fetchOfferPriceHistoryAuditByOfferIdMock).toHaveBeenCalledWith("123");
    expect(json.entityKey).toBe("family-mleko");
    expect(json.snapshots).toHaveLength(1);
  });

  it("returns 400 when offerId is missing", async () => {
    const { GET } = await import("./route");
    const response = await GET(
      new Request("http://localhost:3000/api/admin/price-history"),
    );

    expect(response.status).toBe(400);
  });

  it("returns the guard response for unauthorized callers", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: false,
      response: new Response("forbidden", { status: 403 }),
    });

    const { GET } = await import("./route");
    const response = await GET(
      new Request("http://localhost:3000/api/admin/price-history?offerId=123"),
    );

    expect(response.status).toBe(403);
    expect(fetchOfferPriceHistoryAuditByOfferIdMock).not.toHaveBeenCalled();
  });
});
