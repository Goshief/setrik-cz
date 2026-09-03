import type { ProductCardData } from "@/components/prehled/types";
import type { OfferRow } from "@/lib/offerDisplay";

export const HOME_OFFERS_API_PATH = "/api/home/offers";

export type HomeOffersLivePhase = "loading" | "live" | "empty" | "unavailable";

export type HomeOffersApiResponse = {
  offers: OfferRow[];
  unavailable: boolean;
  statusDateYmd: string;
  productCardsByOfferId: Record<string, ProductCardData>;
};

export type HomeOffersViewState = {
  offers: OfferRow[];
  productCardsByOfferId: Record<string, ProductCardData>;
  statusDateYmd: string;
  phase: HomeOffersLivePhase;
  unavailable: boolean;
};

/**
 * Homepage is prerendered as static HTML. An empty bake must stay in a loading
 * phase until the request-time API answers, so visitors never see a frozen
 * "temporarily unavailable" shell while the offers database is reachable.
 */
export function resolveHomeOffersViewState(input: {
  initialOffers: OfferRow[];
  initialUnavailable: boolean;
  initialProductCardsByOfferId: Record<string, ProductCardData>;
  initialStatusDateYmd: string;
  fetchStatus: "pending" | "ok" | "error";
  fetched: HomeOffersApiResponse | null;
}): HomeOffersViewState {
  if (input.fetchStatus === "ok" && input.fetched) {
    const offers = input.fetched.offers;
    if (offers.length > 0) {
      return {
        offers,
        productCardsByOfferId: input.fetched.productCardsByOfferId,
        statusDateYmd: input.fetched.statusDateYmd,
        phase: "live",
        unavailable: false,
      };
    }
    const unavailable = input.fetched.unavailable;
    return {
      offers: [],
      productCardsByOfferId: {},
      statusDateYmd: input.fetched.statusDateYmd,
      phase: unavailable ? "unavailable" : "empty",
      unavailable,
    };
  }

  if (input.fetchStatus === "error") {
    if (input.initialOffers.length > 0) {
      return {
        offers: input.initialOffers,
        productCardsByOfferId: input.initialProductCardsByOfferId,
        statusDateYmd: input.initialStatusDateYmd,
        phase: "live",
        unavailable: false,
      };
    }
    return {
      offers: [],
      productCardsByOfferId: {},
      statusDateYmd: input.initialStatusDateYmd,
      phase: "unavailable",
      unavailable: true,
    };
  }

  if (input.initialOffers.length > 0) {
    return {
      offers: input.initialOffers,
      productCardsByOfferId: input.initialProductCardsByOfferId,
      statusDateYmd: input.initialStatusDateYmd,
      phase: "live",
      unavailable: false,
    };
  }

  return {
    offers: [],
    productCardsByOfferId: {},
    statusDateYmd: input.initialStatusDateYmd,
    phase: "loading",
    unavailable: false,
  };
}

export function nabidkySlovo(n: number): string {
  if (n === 1) return "nabídka";
  if (n >= 2 && n <= 4) return "nabídky";
  return "nabídek";
}
