import type { OfferRow } from "@/lib/offerDisplay";
import { round2 } from "@/lib/parsePrice";
import { canonicalProductKeyForOffer } from "@/domain/offers/normalizeName";
import { resolveOfferPrice } from "@/domain/offers/priceModel";

/**
 * Aktivní nepodmíněná shopping cena. Loyalty role není v shopping kontextu
 * povolená, dokud aplikace nemá explicitní uživatelskou volbu věrnostní ceny.
 */
export function bestPayableOfferKc(
  offer: OfferRow,
  today?: string | Date,
): number | null {
  const resolved = resolveOfferPrice(offer, "shopping", today);
  return resolved.isPubliclyUsable && resolved.validityState === "active"
    ? resolved.effectivePrice
    : null;
}

/**
 * Referenční cena ze stejného resolveru jako comparison úspora.
 * Parametr `bestPay` zůstává pouze kvůli kompatibilitě stávajících volání.
 */
export function referenceBeforeBestPayKc(
  offer: OfferRow,
  _bestPay: number,
  today?: string | Date,
): number | null {
  const resolved = resolveOfferPrice(offer, "comparison", today);
  return resolved.isPubliclyUsable && resolved.validityState === "active"
    ? resolved.referencePrice
    : null;
}

export function savingsVersusReferenceKc(
  offer: OfferRow,
  today?: string | Date,
): number {
  const resolved = resolveOfferPrice(offer, "comparison", today);
  return resolved.isPubliclyUsable && resolved.validityState === "active"
    ? (resolved.savingsAmount ?? 0)
    : 0;
}

/**
 * Agregovaná úspora po produktech: pro každý produkt seskupíme řádky (kanonický název),
 * nejvyšší resolverem doloženou úsporu jednoho aktivního řádku. Produktové párování
 * a seskupení zůstává stejné; ceny a reference se nekombinují mezi různými řádky.
 */
export function aggregateProductSavingsKc(
  offers: OfferRow[],
  today?: string | Date,
): number {
  const productGroups = new Map<string, OfferRow[]>();
  for (const o of offers) {
    const key = canonicalProductKeyForOffer(o);
    const arr = productGroups.get(key) ?? [];
    arr.push(o);
    productGroups.set(key, arr);
  }

  let total = 0;
  for (const rows of productGroups.values()) {
    let bestSavings = 0;
    for (const o of rows) {
      const savings = savingsVersusReferenceKc(o, today);
      if (savings > bestSavings) bestSavings = savings;
    }
    total += bestSavings;
  }
  return round2(total);
}
