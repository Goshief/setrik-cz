import { describe, expect, it } from "vitest";
import type { OfferRow } from "./offerDisplay";
import {
  buildHomeOfferSavingsById,
  nabidkySlovo,
  resolveHomeOffersViewState,
  type HomeOffersApiResponse,
} from "./homeOffersLive";

function offer(id: string): OfferRow {
  return {
    id,
    store_id: "lidl",
    extracted_name: "Máslo",
    normalized_name: "maslo",
    price_total: 39.9,
    brand: null,
    category: null,
    unit_price_value: null,
    unit_price_unit: null,
    review_status: "published",
    review_reason: null,
  };
}

const emptyCards = {};

function fetched(offers: OfferRow[], unavailable = false): HomeOffersApiResponse {
  return {
    offers,
    unavailable,
    statusDateYmd: "2026-09-03",
    productCardsByOfferId: {},
  };
}

describe("resolveHomeOffersViewState", () => {
  it("keeps an empty static bake in loading until the live API answers", () => {
    const state = resolveHomeOffersViewState({
      initialOffers: [],
      initialUnavailable: true,
      initialProductCardsByOfferId: emptyCards,
      initialStatusDateYmd: "2026-09-01",
      fetchStatus: "pending",
      fetched: null,
    });
    expect(state.phase).toBe("loading");
    expect(state.unavailable).toBe(false);
    expect(state.offers).toEqual([]);
  });

  it("shows baked products immediately while a refresh is in flight", () => {
    const baked = [offer("1")];
    const state = resolveHomeOffersViewState({
      initialOffers: baked,
      initialUnavailable: false,
      initialProductCardsByOfferId: emptyCards,
      initialStatusDateYmd: "2026-09-01",
      fetchStatus: "pending",
      fetched: null,
    });
    expect(state.phase).toBe("live");
    expect(state.offers).toEqual(baked);
  });

  it("replaces an empty bake with live offers from the request-time API", () => {
    const live = [offer("7"), offer("8")];
    const state = resolveHomeOffersViewState({
      initialOffers: [],
      initialUnavailable: true,
      initialProductCardsByOfferId: emptyCards,
      initialStatusDateYmd: "2026-09-01",
      fetchStatus: "ok",
      fetched: fetched(live),
    });
    expect(state.phase).toBe("live");
    expect(state.unavailable).toBe(false);
    expect(state.offers).toEqual(live);
  });

  it("treats a successful empty catalog as empty, not an outage", () => {
    const state = resolveHomeOffersViewState({
      initialOffers: [],
      initialUnavailable: true,
      initialProductCardsByOfferId: emptyCards,
      initialStatusDateYmd: "2026-09-01",
      fetchStatus: "ok",
      fetched: fetched([], false),
    });
    expect(state.phase).toBe("empty");
    expect(state.unavailable).toBe(false);
  });

  it("keeps baked products when the live API reports an outage", () => {
    const baked = [offer("1")];
    const state = resolveHomeOffersViewState({
      initialOffers: baked,
      initialUnavailable: false,
      initialProductCardsByOfferId: emptyCards,
      initialStatusDateYmd: "2026-09-01",
      fetchStatus: "ok",
      fetched: fetched([], true),
    });
    expect(state.phase).toBe("live");
    expect(state.unavailable).toBe(false);
    expect(state.offers).toEqual(baked);
  });

  it("marks a live outage as unavailable only when there is no baked feed", () => {
    const state = resolveHomeOffersViewState({
      initialOffers: [],
      initialUnavailable: true,
      initialProductCardsByOfferId: emptyCards,
      initialStatusDateYmd: "2026-09-01",
      fetchStatus: "ok",
      fetched: fetched([], true),
    });
    expect(state.phase).toBe("unavailable");
    expect(state.unavailable).toBe(true);
    expect(state.offers).toEqual([]);
  });

  it("keeps baked products when the live refresh fails", () => {
    const baked = [offer("1")];
    const state = resolveHomeOffersViewState({
      initialOffers: baked,
      initialUnavailable: false,
      initialProductCardsByOfferId: emptyCards,
      initialStatusDateYmd: "2026-09-01",
      fetchStatus: "error",
      fetched: null,
    });
    expect(state.phase).toBe("live");
    expect(state.offers).toEqual(baked);
  });

  it("marks a failed live fetch as unavailable only when there is no baked feed", () => {
    const state = resolveHomeOffersViewState({
      initialOffers: [],
      initialUnavailable: false,
      initialProductCardsByOfferId: emptyCards,
      initialStatusDateYmd: "2026-09-01",
      fetchStatus: "error",
      fetched: null,
    });
    expect(state.phase).toBe("unavailable");
    expect(state.unavailable).toBe(true);
  });
});

describe("buildHomeOfferSavingsById", () => {
  it("maps positive savings from the same offers the live blocks share", () => {
    expect(buildHomeOfferSavingsById([])).toEqual({});
    expect(buildHomeOfferSavingsById([offer("1")])).toEqual({});
  });
});

describe("nabidkySlovo", () => {
  it("uses Czech plural forms", () => {
    expect(nabidkySlovo(1)).toBe("nabídka");
    expect(nabidkySlovo(3)).toBe("nabídky");
    expect(nabidkySlovo(10)).toBe("nabídek");
  });
});
