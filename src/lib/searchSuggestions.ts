import { displayNameFromOffer } from "@/domain/offers/normalizeName";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  formatPrice,
  getDisplayPackQty,
  getDisplayPackUnit,
  getDisplayPackUnitQty,
} from "@/lib/offerDisplay";
import { normalizeDatabaseOfferId } from "@/lib/offerId";
import { resolveOfferCardImageUrl } from "@/lib/mapOfferToProductCard";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

export const SEARCH_SUGGESTION_MIN_CHARS = 2;
export const SEARCH_SUGGESTION_MAX_RESULTS = 8;
export const SEARCH_SUGGESTION_QUERY_LIMIT = 32;
export const SEARCH_SUGGESTION_DEBOUNCE_MS = 275;

export const SEARCH_SUGGESTION_COLUMNS = [
  "id",
  "store_id",
  "extracted_name",
  "normalized_name",
  "brand",
  "brand_canonical",
  "notes",
  "price_total",
  "pack_qty",
  "pack_unit",
  "pack_unit_qty",
  "product_family_key",
  "approved_image_key",
  "suggested_image_key",
  "image_key",
  "candidate_image_key",
] as const;

export const SEARCH_SUGGESTION_SELECT = SEARCH_SUGGESTION_COLUMNS.join(",");

export type SearchSuggestion = {
  id: string;
  name: string;
  store: string;
  price: string;
  pack: string | null;
  imageUrl: string | null;
  href: string;
  productIdentity: string;
};

function normalizedIdentityPart(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function productIdentity(offer: OfferRow): string {
  const family = normalizedIdentityPart(offer.product_family_key);
  if (family) return `family:${family}`;
  const normalized = normalizedIdentityPart(offer.normalized_name);
  if (normalized) return `normalized:${normalized}`;
  return `name:${normalizedIdentityPart(offer.extracted_name)}`;
}

function formatPack(offer: OfferRow): string | null {
  const qty = getDisplayPackQty(offer);
  const unitQty = getDisplayPackUnitQty(offer);
  const unit = getDisplayPackUnit(offer);
  const unitPart = [unitQty, unit].filter(Boolean).join(" ");
  if (qty && unitPart) return `${qty} × ${unitPart}`;
  return unitPart || (qty ? `${qty} ks` : null);
}

function rowToOffer(row: Record<string, unknown>): OfferRow {
  return {
    ...row,
    id: normalizeDatabaseOfferId(row.id),
    store_id: row.store_id == null ? null : String(row.store_id),
    extracted_name:
      row.extracted_name == null ? null : String(row.extracted_name),
    normalized_name:
      row.normalized_name == null ? null : String(row.normalized_name),
    brand: row.brand == null ? null : String(row.brand),
    category: null,
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
  } as unknown as OfferRow;
}

/** Deduplikace probíhá na serveru, takže browser dostane nejvýše osm položek. */
export function buildSearchSuggestions(
  rows: Record<string, unknown>[],
): SearchSuggestion[] {
  const out: SearchSuggestion[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    let offer: OfferRow;
    try {
      offer = rowToOffer(row);
    } catch {
      continue;
    }
    const identity = productIdentity(offer);
    if (!identity || seen.has(identity)) continue;
    seen.add(identity);

    out.push({
      id: offer.id,
      name: displayNameFromOffer(offer),
      store: formatStoreDisplayName(offer.store_id),
      price: formatPrice(offer.price_total),
      pack: formatPack(offer),
      imageUrl: resolveOfferCardImageUrl(offer),
      href: `/nabidka/${encodeURIComponent(offer.id)}`,
      productIdentity: identity,
    });
    if (out.length >= SEARCH_SUGGESTION_MAX_RESULTS) break;
  }

  return out;
}
