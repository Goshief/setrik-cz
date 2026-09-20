import snapshot from "@/data/offersSnapshot20260920.json";
import type { OfferRow } from "@/lib/offerDisplay";
import { runUserFacingOfferPipeline } from "@/domain/offers/userFacingPipeline";
import { preferLoyaltyRowWhenFlyerPairExists } from "@/lib/mergeFlyerLoyaltyOffers";
import { enrichOffersWithCardImageUrls } from "@/lib/mapOfferToProductCard";
import { prioritizeHomepageOffers } from "@/lib/prioritizeHomepageOffers";

/**
 * Dated, immutable public catalog exported from offers_visible.
 * This is a service-outage fallback, NOT a live price feed. On every request
 * re-check each offer's validity and the established public-offer guards.
 * The screenshot's missing products must never be patched with invented prices.
 */
export const OFFERS_SNAPSHOT_AS_OF = snapshot.snapshotAsOf;

export function getDatedRecoveryOffers(todayYmd = new Date().toISOString().slice(0, 10)): OfferRow[] {
  if (todayYmd < snapshot.snapshotAsOf) return [];
  const raw = (snapshot.offers as unknown as OfferRow[]).filter((offer) => {
    const from = String(offer.valid_from ?? "").slice(0, 10);
    const to = String(offer.valid_to ?? "").slice(0, 10);
    return from !== "" && to !== "" && from <= todayYmd && to >= todayYmd;
  }).map((offer) => ({ ...offer, id: String(offer.id) }));
  const { offers } = runUserFacingOfferPipeline(raw, todayYmd);
  return enrichOffersWithCardImageUrls(preferLoyaltyRowWhenFlyerPairExists(offers));
}

export function getDatedRecoveryHomeOffers(todayYmd?: string): OfferRow[] {
  return prioritizeHomepageOffers(getDatedRecoveryOffers(todayYmd)).slice(0, 40);
}
