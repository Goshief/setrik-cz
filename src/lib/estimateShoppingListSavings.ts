import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  bestPayableOfferKc,
  savingsVersusReferenceKc,
} from "@/lib/shoppingListOfferBestPrice";
import { bestOfferForShoppingEntry } from "@/lib/shoppingListScenarios";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Odhad celkové úhrady — stejná aktivní nepodmíněná shopping cena jako na řádku
 * seznamu a ve scénářích. Loyalty cena se bez uživatelské volby nezapočítává.
 */
export function estimateShoppingListTotalPayKc(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
): number {
  let total = 0;

  for (const e of entries) {
    const offer = bestOfferForShoppingEntry(e, offers);
    const best = offer ? bestPayableOfferKc(offer) : null;
    if (best != null) total += best * e.quantity;
  }

  return round2(total);
}

/**
 * Odhad součtu úspor: u každého řádku **referenční cena** (běžná / před slevou)
 * minus **nejlepší platba** (viz `savingsVersusReferenceKc`).
 */
export function estimateShoppingListSavingsKc(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
): number {
  let total = 0;

  for (const e of entries) {
    const offer = bestOfferForShoppingEntry(e, offers);
    if (offer) total += savingsVersusReferenceKc(offer) * e.quantity;
  }

  return round2(total);
}
