import type { ProductCardData } from "@/components/prehled/types";
import type { OfferRow } from "@/lib/offerDisplay";

/**
 * Minimální `OfferRow` pro akce nákupního seznamu z dat karty (bez plného řádku z DB).
 */
export function productCardDataToOfferRow(p: ProductCardData): OfferRow {
  const id = p.offerIdRaw ?? p.id.replace(/-\d+$/, "") ?? p.id;
  return {
    id,
    store_id: p.storeIdRaw ?? null,
    extracted_name: p.name,
    normalized_name: p.nameHint ?? null,
    comparable_group_key: null,
    price_total: p.currentPrice,
    price_standard: p.hasSale ? p.originalPrice : undefined,
    price_after_sale: p.afterSalePrice ?? undefined,
    price_with_loyalty_card: p.loyaltyPrice ?? undefined,
    has_loyalty_card_price: p.hasLoyaltyCard ?? undefined,
    brand: null,
    brand_type: null,
    category: p.categoryRaw ?? null,
    pack_qty: null,
    pack_unit: null,
    pack_unit_qty: null,
    unit_base: null,
    unit_base_qty: null,
    valid_from: null,
    valid_to: null,
    is_active_today: true,
    is_future: p.saleSoon,
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
  };
}
