import type { OfferRow } from "@/lib/offerDisplay";

/**
 * Public API allowlist. Never spread a database row into an unauthenticated
 * JSON response: the database view contains operational and review metadata.
 * This DTO is intentionally conservative during P0 incident containment.
 */
const PUBLIC_OFFER_FIELDS = [
  "id", "store_id", "extracted_name", "normalized_name",
  "product_family_key", "comparable_group_key",
  "price_total", "price_corrected_total", "price_standard",
  "price_after_sale", "price_with_loyalty_card", "has_loyalty_card_price",
  "price_public_blocked", "price_anomaly_flag", "price_anomaly_severity",
  "promo_type", "brand", "brand_type", "category", "subcategory",
  "pack_qty", "pack_unit", "pack_unit_qty",
  "unit_base", "unit_base_qty", "multipack_count",
  "multipack_item_qty", "multipack_total_base_qty",
  "valid_from", "valid_to", "is_active_today", "is_future",
  "unit_price_value", "unit_price_unit",
  "image_url", "approved_image_key", "image_key",
  "primary_image_asset_id", "card_image_url",
  "card_image_fallback_url", "card_image_confidence",
  "card_image_source", "source_type",
] as const;

export const PUBLIC_HOME_API_MAX_OFFERS = 24;
export const PUBLIC_AKCE_API_MAX_OFFERS = 24;
export const PUBLIC_AKCE_API_MAX_PAGE = 5;

/** Only render paid disclosure for explicit advertising metadata, never positional guesses. */
export function isExplicitSponsoredOffer(offer: OfferRow): boolean {
  const record = offer as Record<string, unknown>;
  const slotMeta = record.slotMeta;
  const sponsoredSlot =
    typeof slotMeta === "object" &&
    slotMeta !== null &&
    (slotMeta as { slotType?: unknown }).slotType === "sponsored";
  return record.sponsored === true || record.editorial_sponsored === true || sponsoredSlot;
}

export function toPublicOffer(offer: OfferRow): OfferRow {
  const record = offer as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const key of PUBLIC_OFFER_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      output[key] = record[key];
    }
  }
  // Only explicitly declared commercial placements get an advertising badge.
  // Never infer sponsorship from card position, retailer or discounted price,
  // and never expose campaign/admin metadata in the public catalog payload.
  if (isExplicitSponsoredOffer(offer)) {
    output.sponsored = true;
  }
  return output as OfferRow;
}

export function toPublicOffers(offers: OfferRow[], max: number): OfferRow[] {
  return offers.slice(0, Math.max(0, max)).map(toPublicOffer);
}
