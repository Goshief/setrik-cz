import { beforeEach, describe, expect, it, vi } from "vitest";

const browser = vi.hoisted(() => {
  const storage = new Map<string, string>();
  return {
    storage,
    post: vi.fn(),
    window: {
      location: { pathname: "/akce", search: "" },
      document: { referrer: "" },
      navigator: { doNotTrack: "0", webdriver: false },
      crypto: { randomUUID: vi.fn(() => `id-${Math.random().toString(16).slice(2)}`) },
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
    },
  };
});

vi.mock("./browserEnv", () => ({
  isBrowser: () => true,
  getBrowserWindow: () => browser.window,
  getBrowserNavigator: () => browser.window.navigator,
  postAnalyticsJson: (...args: unknown[]) => browser.post(...args),
}));

describe("browser analytics instrumentation", () => {
  beforeEach(() => {
    vi.resetModules();
    browser.storage.clear();
    browser.post.mockReset();
  });

  it("emits page, search, offer, and add-to-list events with real context", async () => {
    const analytics = await import("./client");
    analytics.trackPageView("/akce");
    analytics.trackSearch({ query: "máslo", resultCount: 4, pathname: "/hledat" });
    analytics.trackOfferInteraction("search_result_click", {
      offerId: "offer-1",
      storeId: "store-1",
      searchQuery: "máslo",
    });
    analytics.trackOfferInteraction("click", {
      offerId: "offer-2",
      searchQuery: "máslo",
    });
    analytics.trackEvent("add_to_list", {
      offerId: "offer-1",
      storeId: "store-1",
      search_query: "máslo",
    });
    analytics.flushAnalytics();

    expect(browser.post).toHaveBeenCalledOnce();
    const payload = JSON.parse(String(browser.post.mock.calls[0]?.[1]));
    const names = payload.events.map((event: { event_name: string }) => event.event_name);
    expect(payload.events.every((event: { event_id?: string }) => Boolean(event.event_id))).toBe(true);
    expect(new Set(payload.events.map((event: { event_id: string }) => event.event_id)).size)
      .toBe(payload.events.length);
    expect(names).toEqual(expect.arrayContaining([
      "session_started",
      "page_view",
      "search_performed",
      "search_result_clicked",
      "add_to_list",
    ]));
    expect(payload.events.find((event: { event_name: string }) => event.event_name === "search_performed"))
      .toMatchObject({ search_query: "máslo", properties: { result_count: 4 } });
    expect(names.filter((name: string) => name === "search_result_clicked")).toHaveLength(2);
    expect(names).not.toContain("offer_clicked");
  });

  it("isolates transport failures from product behavior", async () => {
    browser.post.mockImplementation(() => {
      throw new Error("network down");
    });
    const analytics = await import("./client");
    expect(() => {
      analytics.trackPageView("/akce");
      analytics.flushAnalytics();
    }).not.toThrow();
  });
});
