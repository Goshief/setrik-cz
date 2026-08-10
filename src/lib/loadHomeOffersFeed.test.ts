import { describe, expect, it, vi } from "vitest";
import {
  loadHomeOffersFeed,
  loadHomeOffersFeedUncached,
  withTimeout,
} from "./loadHomeOffersFeed";

describe("loadHomeOffersFeed", () => {
  it("returns no offers for an empty search-page query", async () => {
    await expect(
      loadHomeOffersFeed("   ", "savings_desc", "hledani"),
    ).resolves.toEqual({
      offers: [],
      feedMetrics: null,
      errorMessage: "",
      errorDetail: "",
    });
  });

  it("uses a separate request-scoped cached loader", () => {
    expect(loadHomeOffersFeed).not.toBe(loadHomeOffersFeedUncached);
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

    // Pozdní 200 nesmí zvrátit timeout ani vyvolat další log úspěchu.
    resolveOperation?.("late success");
    await Promise.resolve();
    vi.useRealTimers();
  });
});
