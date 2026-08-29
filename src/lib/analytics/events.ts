import {
  CANONICAL_EVENT_NAMES,
  LEGACY_EVENT_NAMES,
  isCanonicalEventName,
  isLegacyEventName,
  toCanonicalEventName,
} from "@/lib/analytics/taxonomy";

export const EVENT_NAMES = [...CANONICAL_EVENT_NAMES, ...LEGACY_EVENT_NAMES] as const;

export type EventName = (typeof EVENT_NAMES)[number];

export type TrackEventPayload = Record<string, unknown>;

export type GrainEarnedReason = "add_to_list";

/** Payload pro `grain_earned` — pouze po skutečném udělení odměny. */
export type GrainEarnedEventPayload = {
  amount: number;
  reason: GrainEarnedReason;
  offerId: string;
  placement?: string;
  source?: string;
};

/** Payload pro `offer_card_click` — organické kliky na kartu nabídky. */
export type OfferCardClickEventPayload = {
  offerId: string;
  storeId: string | null;
  storeName: string | null;
  offerName: string | null;
  placement: string;
  position: number | null;
};

/** Payload pro `sponsored_offer_click` — placené umístění na kartě. */
export type SponsoredOfferClickEventPayload = OfferCardClickEventPayload & {
  sponsored: true;
  sponsorLabel: string | null;
  sponsorPriority: number | null;
  campaignId?: string;
};

export type OfferClickCatalogEvent =
  | { name: "offer_card_click"; payload: OfferCardClickEventPayload }
  | { name: "sponsored_offer_click"; payload: SponsoredOfferClickEventPayload };

/** Payload pro `sponsored_offer_view` — zobrazení sponzorované karty ve viewportu. */
export type SponsoredOfferViewEventPayload = {
  offerId: string;
  storeName: string;
  placement: string;
  sponsored: true;
  sponsorLabel?: string;
  campaignId?: string;
};

/** Payload for `seasonal_hub_click` — click from homepage seasonal hubs rail. */
export type SeasonalHubClickEventPayload = {
  hub_slug: string;
  hub_title: string;
  source: "homepage";
};

/** Známá umístění partner CTA (rozšiřitelné přes `PartnerCtaPlacement`). */
export const PARTNER_CTA_PLACEMENTS = [
  "pro-obchody",
  "pro-obchody-hero",
  "pro-obchody-final",
  "homepage_sidebar",
  "akce-partner-secondary",
  "homepage-empty-partner",
  "homepage-discovery-partner",
] as const;

export type PartnerCtaPlacement = (typeof PARTNER_CTA_PLACEMENTS)[number];

/** Hero CTA na `/pro-obchody`. */
export const PRO_OBCHODY_HERO_CTA_PLACEMENT: PartnerCtaPlacement =
  "pro-obchody-hero";

/** Finální CTA na `/pro-obchody`. */
export const PRO_OBCHODY_FINAL_CTA_PLACEMENT: PartnerCtaPlacement =
  "pro-obchody-final";

/** Payload pro `partner_cta_click`. */
export type PartnerCtaClickEventPayload = {
  placement: PartnerCtaPlacement;
  target_url: string;
  /** Legacy alias kept for older callers. */
  target?: string;
};

/** Payload pro obecné CTA měření napříč webem. */
export type CtaClickEventPayload = {
  placement: string;
  target_url: string;
  ctaType?: "primary" | "secondary" | "navigation" | "discovery" | "premium";
  label?: string;
};

/** Payload pro `favorite_offer` — pouze při přidání do sledovaných (ne při odebrání). */
export type FavoriteOfferEventPayload = {
  offerId: string;
  placement: string;
  storeId?: string | null;
  storeName?: string | null;
  offerName?: string | null;
  category?: string | null;
  subcategory?: string | null;
  brand?: string | null;
};

/** Payload pro `favorite_store` — explicitní volba oblíbeného obchodu uživatelem. */
export type FavoriteStoreEventPayload = {
  storeId: string;
  storeName: string;
  placement: string;
};

/** Payload pro `category_page_view` — jednorázově po načtení SEO kategorie. */
export type CategoryPageViewEventPayload = {
  placement: "category_hub";
  path: string;
  categorySlug: string;
  categoryName: string;
};

/** Payload pro `store_page_view` — jednorázově po načtení SEO obchodu. */
export type StorePageViewEventPayload = {
  placement: "store_hub";
  path: string;
  storeSlug: string;
  storeName: string;
};

export function isEventName(value: unknown): value is EventName {
  return isCanonicalEventName(value) || isLegacyEventName(value);
}

/**
 * Maps legacy / raw analytics names to the stored canonical name.
 * Returns null when the event cannot be normalized.
 */
export function normalizeEventName(
  rawName: string,
  payload?: Record<string, unknown>,
): EventName | null {
  const trimmed = rawName.trim();
  if (trimmed === "cta_click" && payload?.ctaType === "partner") {
    return "navigation_clicked";
  }
  return toCanonicalEventName(trimmed);
}
