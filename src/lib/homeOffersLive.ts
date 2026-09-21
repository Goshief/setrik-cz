import type { ProductCardData } from "@/components/prehled/types";
import type { OfferRow } from "@/lib/offerDisplay";
import { stableOfferIdString } from "@/lib/offerId";
import { savingsVersusReferenceKc } from "@/lib/shoppingListOfferBestPrice";

export const HOME_OFFERS_API_PATH = "/api/home/offers";

export type HomeOffersLivePhase = "loading" | "live" | "empty" | "unavailable";

export type HomeOffersApiResponse = {
  offers: OfferRow[];
  unavailable: boolean;
  statusDateYmd: string;
  productCardsByOfferId: Record<string, ProductCardData>;
  /** Dated fallback when upstream data API is quota-restricted; never claim these are live. */
  snapshotAsOf?: string;
  /** Published CMS toggle for the separate, clearly labelled sponsored section. */
  sponsoredEnabled?: boolean;
};

export type HomeOffersViewState = {
  offers: OfferRow[];
  productCardsByOfferId: Record<string, ProductCardData>;
  statusDateYmd: string;
  phase: HomeOffersLivePhase;
  unavailable: boolean;
  snapshotAsOf?: string;
};

/**
 * Homepage is prerendered as static HTML. An empty bake must stay in a loading
 * phase until the request-time API answers. A live outage must not replace a
 * baked catalog with the "temporarily unavailable" empty shell.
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
    if (input.fetched.unavailable) {
      return bakedOrUnavailable(input);
    }
    const offers = input.fetched.offers;
    if (offers.length > 0) {
      return {
        offers,
        productCardsByOfferId: input.fetched.productCardsByOfferId,
        statusDateYmd: input.fetched.statusDateYmd,
        phase: "live",
        unavailable: false,
        snapshotAsOf: input.fetched.snapshotAsOf,
      };
    }
    return {
      offers: [],
      productCardsByOfferId: {},
      statusDateYmd: input.fetched.statusDateYmd,
      phase: "empty",
      unavailable: false,
    };
  }

  if (input.fetchStatus === "error") {
    return bakedOrUnavailable(input);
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

function bakedOrUnavailable(input: {
  initialOffers: OfferRow[];
  initialProductCardsByOfferId: Record<string, ProductCardData>;
  initialStatusDateYmd: string;
}): HomeOffersViewState {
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

export function buildHomeOfferSavingsById(
  offers: OfferRow[],
): Record<string, number> {
  const offerSavingsById: Record<string, number> = {};
  for (const offer of offers) {
    const id = stableOfferIdString(offer.id);
    if (!id) continue;
    const savings = savingsVersusReferenceKc(offer);
    if (savings > 0) offerSavingsById[id] = savings;
  }
  return offerSavingsById;
}

export function nabidkySlovo(n: number): string {
  if (n === 1) return "nabídka";
  if (n >= 2 && n <= 4) return "nabídky";
  return "nabídek";
}
