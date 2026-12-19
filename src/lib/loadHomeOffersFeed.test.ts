import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  loadHomeOffersFeed,
  loadHomeOffersFeedUncached,
  withTimeout,
} from "./loadHomeOffersFeed";

const { fetchOffersForUserFeedWithAbortSignal } = vi.hoisted(() => ({
  fetchOffersForUserFeedWithAbortSignal: vi.fn(),
}));

vi.mock("@/lib/fetchOffersUserFeed", () => ({
  fetchOffersForUserFeedWithAbortSignal,
}));

vi.mock("@/lib/supabaseClient", () => ({
  isSupabaseConfigured: () => true,
}));

function bundle(count: number) {
  return {
    offers: Array.from({ length: count }, (_, index) => ({
      id: index + 1,
      extracted_name: `Produkt ${index + 1}`,
      store_id: "lidl",
      price_total: 20 + index,
      valid_from: "2026-08-20",
      valid_to: "2026-09-10",
      is_active_today: true,
    })),
    metrics: {
      inputCount: count,
      blockedBeforeDedupe: 0,
      blockedByReason: {
        expired: 0,
        future: 0,
        pipeline_not_published: 0,
        invalid_dates: 0,
        invalid_price: 0,
        invalid_identity: 0,
      },
      duplicateDropped: 0,
      outputCount: count,
      pipelineMode: "legacy",
      expiredBlocked: 0,
    },
    dataAsOfYmd: "2026-08-20",
  };
}

describe("loadHomeOffersFeed", () => {
  beforeEach(() => {
    fetchOffersForUserFeedWithAbortSignal.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns no offers for an empty search-page query", async () => {
    await expect(
      loadHomeOffersFeed("   ", "savings_desc", "hledani"),
    ).resolves.toEqual({
      offers: [],
      feedMetrics: null,
      errorMessage: "",
      errorDetail: "",
      unavailable: false,
    });
  });

  it("uses a separate request-scoped cached loader", () => {
    expect(loadHomeOffersFeed).not.toBe(loadHomeOffersFeedUncached);
  });

  it("loads a blank homepage query from the bounded default feed without location filters", async () => {
    fetchOffersForUserFeedWithAbortSignal.mockResolvedValue(bundle(200));

    const result = await loadHomeOffersFeedUncached("", "date_desc", "home");

    expect(result.offers).toHaveLength(40);
    expect(result.unavailable).toBe(false);
    expect(fetchOffersForUserFeedWithAbortSignal).toHaveBeenCalledTimes(1);
    expect(fetchOffersForUserFeedWithAbortSignal).toHaveBeenCalledWith(
      expect.any(AbortSignal),
      "",
      "",
      "",
      "date_desc",
      "",
      200,
    );
  });

  it("preserves server-side filtering for a non-empty search query", async () => {
    fetchOffersForUserFeedWithAbortSignal.mockResolvedValue(bundle(3));

    const result = await loadHomeOffersFeedUncached(
      "máslo",
      "savings_desc",
      "hledani",
    );

    expect(result.offers).toHaveLength(3);
    expect(fetchOffersForUserFeedWithAbortSignal).toHaveBeenCalledWith(
      expect.any(AbortSignal),
      "máslo",
      "",
      "",
      "date_desc",
      "",
      500,
    );
  });

  it("keeps the homepage renderable when the default feed is empty", async () => {
    fetchOffersForUserFeedWithAbortSignal.mockResolvedValue(bundle(0));

    const result = await loadHomeOffersFeedUncached("", "date_desc", "home");

    expect(result.offers).toEqual([]);
    expect(result.errorMessage).toBe("");
    expect(result.unavailable).toBe(false);
    expect(fetchOffersForUserFeedWithAbortSignal).toHaveBeenCalledTimes(1);
  });

  it("keeps homepage fallback blocks available during a backend outage", async () => {
    vi.useFakeTimers();
    fetchOffersForUserFeedWithAbortSignal.mockRejectedValue(
      new Error("backend unavailable"),
    );

    const resultPromise = loadHomeOffersFeedUncached("", "date_desc", "home");
    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.offers).toEqual([]);
    expect(result.errorMessage).toBe("");
    expect(result.unavailable).toBe(true);
    expect(fetchOffersForUserFeedWithAbortSignal).toHaveBeenCalledTimes(1);
  });

  it("reports a query backend failure as an error, not a valid zero-result catalog", async () => {
    vi.useFakeTimers();
    fetchOffersForUserFeedWithAbortSignal.mockRejectedValue(
      new Error("backend unavailable"),
    );

    const resultPromise = loadHomeOffersFeedUncached(
      "máslo",
      "savings_desc",
      "hledani",
    );
    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.offers).toEqual([]);
    expect(result.errorMessage).toBe(
      "Nepodařilo se načíst nabídky. Zkuste to prosím znovu.",
    );
    expect(result.unavailable).toBe(true);
    expect(fetchOffersForUserFeedWithAbortSignal).toHaveBeenCalledTimes(1);
  });

  it("aborts a timed-out request and ignores its late completion", async () => {
    vi.useFakeTimers();
    let resolveOperation: ((value: string) => void) | undefined;
    let signal: AbortSignal | undefined;
    const operation = new Promise<string>((resolve) => {
      resolveOperation = resolve;
    });
    const result = withTimeout(
      (receivedSignal) => {
        signal = receivedSignal;
        return operation;
      },
      30_000,
      "offers",
    );

    const rejection = expect(result).rejects.toThrow(
      "offers timeout after 30000ms",
    );
    await vi.advanceTimersByTimeAsync(30_000);
    await rejection;
    expect(signal?.aborted).toBe(true);

    resolveOperation?.("late success");
    await Promise.resolve();
  });
});
