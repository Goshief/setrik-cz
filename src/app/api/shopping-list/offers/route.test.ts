import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchOffersForUserFeedWithAbortSignal = vi.fn();
const isSupabaseConfigured = vi.fn();
const getDatedRecoveryOffers = vi.fn();


vi.mock("@/lib/offersDatedRecovery", () => ({
  OFFERS_SNAPSHOT_AS_OF: "2026-09-20",
  getDatedRecoveryOffers: (...args: unknown[]) => getDatedRecoveryOffers(...args),
}));

vi.mock("@/lib/fetchOffersUserFeed", () => ({
  fetchOffersForUserFeedWithAbortSignal: (
    ...args: unknown[]
  ) => fetchOffersForUserFeedWithAbortSignal(...args),
}));

vi.mock("@/lib/supabaseClient", () => ({
  isSupabaseConfigured: () => isSupabaseConfigured(),
}));

vi.mock("@/lib/loadHomeOffersFeed", () => ({
  withTimeout: (operation: (signal: AbortSignal) => Promise<unknown>) =>
    operation(new AbortController().signal),
}));

vi.mock("@/lib/supabaseEnv", () => ({
  getSupabaseUrlFromEnv: () => undefined,
  getSupabaseAnonOrPublishableKeyFromEnv: () => undefined,
}));

describe("GET /api/shopping-list/offers", () => {
  beforeEach(() => {
    fetchOffersForUserFeedWithAbortSignal.mockReset();
    getDatedRecoveryOffers.mockReset();
    getDatedRecoveryOffers.mockReturnValue([]);
    isSupabaseConfigured.mockReset();
    isSupabaseConfigured.mockReturnValue(true);
  });

  it("returns a bounded live catalog for the shopping-list client", async () => {
    fetchOffersForUserFeedWithAbortSignal.mockResolvedValue({
      offers: [{ id: "1", extracted_name: "Máslo" }],
      metrics: {},
      dataAsOfYmd: "2026-09-04",
    });

    const { GET } = await import("./route");
    const response = await GET();
    const body = await response.json();

    expect(fetchOffersForUserFeedWithAbortSignal).toHaveBeenCalledWith(
      expect.any(AbortSignal),
      undefined,
      undefined,
      undefined,
      "date_desc",
      "",
      2000,
    );
    expect(response.status).toBe(200);
    expect(body.offers).toHaveLength(1);
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=60");
  });

  it("reports an uncached outage when both catalog paths fail", async () => {
    fetchOffersForUserFeedWithAbortSignal.mockRejectedValue(
      new Error("shopping-list-offers timeout after 8000ms"),
    );

    const { GET } = await import("./route");
    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.offers).toEqual([]);
    expect(body.unavailable).toBe(true);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
