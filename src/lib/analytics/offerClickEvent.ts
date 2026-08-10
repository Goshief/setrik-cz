"use client";

import { isBrowser } from "@/lib/analytics/browserEnv";
import type {
  OfferCardClickEventPayload,
  SponsoredOfferClickEventPayload,
} from "@/lib/analytics/events";
import { resolveSponsoredCampaignId } from "@/lib/homepage/sponsored/sponsoredCatalogEvents";
import { trackEvent } from "@/lib/analytics/trackEvent";

function normalizeOfferId(offerId: string): string | null {
  const trimmed = offerId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Organický klik na kartu nabídky → `offer_card_click`. */
export function trackOfferCardClick(payload: OfferCardClickEventPayload): void {
  if (!isBrowser()) {
    return;
  }

  const offerId = normalizeOfferId(payload.offerId);
  if (!offerId) {
    return;
  }

  trackEvent("offer_card_click", {
    offerId,
    storeId: payload.storeId,
    storeName: payload.storeName,
    offerName: payload.offerName,
    placement: payload.placement,
    position: payload.position,
  });
}

/** Sponzorovaný klik na kartu nabídky → `sponsored_offer_click`. */
export function trackSponsoredOfferClick(
  payload: SponsoredOfferClickEventPayload,
): void {
  if (!isBrowser()) {
    return;
  }

  const offerId = normalizeOfferId(payload.offerId);
  if (!offerId) {
    return;
  }

  const catalogPayload: Record<string, unknown> = {
    offerId,
    storeId: payload.storeId,
    storeName: payload.storeName,
    offerName: payload.offerName,
    placement: payload.placement,
    position: payload.position,
    sponsored: true,
    sponsorLabel: payload.sponsorLabel,
    sponsorPriority: payload.sponsorPriority,
  };

  const campaignId = resolveSponsoredCampaignId({
    campaignId: payload.campaignId,
  });
  if (campaignId) {
    catalogPayload.campaignId = campaignId;
  }

  trackEvent("sponsored_offer_click", catalogPayload);
}
