import type { PromoType } from "./computePromoType";

/**
 * Klíč z kanonických vstupů + unit_base + promo_type (ne raw brand/name).
 *
 * normalized_name_canonical | brand_canonical | unit_base | promo_type
 * Pokud normalized_name_canonical chybí → null.
 */
export function computeDuplicateCandidateKey(
  normalizedNameCanonical: string | null,
  brandCanonical: string | null,
  unitBase: string | null,
  promoType: PromoType,
): string | null {
  if (normalizedNameCanonical == null) return null;

  const b = brandCanonical ?? "";
  const ub =
    unitBase == null || unitBase === undefined ? "" : String(unitBase).trim();
  const pt = promoType ?? "";

  return `${normalizedNameCanonical}|${b}|${ub}|${pt}`;
}
