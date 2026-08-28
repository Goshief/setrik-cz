"use client";

import { isBrowser } from "@/lib/analytics/browserEnv";
import { trackEvent } from "@/lib/analytics/client";
import { trackOfferInteraction } from "@/lib/analytics/client";

export type RuntimeEventPayload = {
  offerId: string;
  category?: string | null;
  subcategory?: string | null;
  brand?: string | null;
  storeId?: string | null;
  name?: string | null;
  source?: string | null;
  badgeType?: string | null;
  badgeSource?: string | null;
  confidence?: number | null;
  reasonCodes?: string[] | null;
  position?: number | null;
  sponsored?: boolean | null;
  eventType:
    | "click"
    | "cta_click"
    | "add_to_cart"
    | "watchlist_add"
    | "badge_generated"
    | "badge_rendered"
    | "offer_clicked";
};

/**
 * Legacy offer-centric helper. Posts through the centralized tracker only.
 */
export function recordRuntimeEvent(payload: RuntimeEventPayload): void {
  try {
    if (!isBrowser()) return;
    if (
      payload.eventType === "badge_generated" ||
      payload.eventType === "badge_rendered" ||
      payload.eventType === "watchlist_add"
    ) {
      return;
    }
    if (payload.eventType === "add_to_cart") {
      trackEvent("add_to_list", {
        offerId: payload.offerId,
        storeId: payload.storeId ?? null,
        category: payload.category ?? null,
        placement: payload.source ?? null,
      });
      return;
    }
    if (payload.eventType === "cta_click") {
      trackEvent("navigation_clicked", {
        offerId: payload.offerId,
        placement: payload.source ?? null,
      });
      return;
    }
    trackOfferInteraction("click", {
      offerId: payload.offerId,
      storeId: payload.storeId ?? null,
      category: payload.category ?? null,
      placement: payload.source ?? null,
      sponsored: payload.sponsored === true,
      position: payload.position ?? null,
      offerName: payload.name ?? null,
    });
  } catch {
    /* analytics must never block UI */
  }
}
