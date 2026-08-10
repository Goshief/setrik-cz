import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import type { OfferRow } from "@/lib/offerDisplay";
import { stableOfferIdString } from "@/lib/offerId";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

/**
 * Nabídky z props odpovídající jedné položce seznamu (stejná logika jako úspory / úhrada).
 */
export function getOffersForShoppingEntry(
  entry: ShoppingListEntry,
  offers: OfferRow[],
): OfferRow[] {
  const want = stableOfferIdString(entry.offerId);
  const offer = offers.find((item) => stableOfferIdString(item.id) === want);
  return offer ? [offer] : [];
}

/** True, pokud u položky existuje alespoň jedna nabídka se stavem „buy“ na kartě. */
export function entryIsBuyNow(
  entry: ShoppingListEntry,
  offers: OfferRow[],
): boolean {
  const list = getOffersForShoppingEntry(entry, offers);
  return list.some((o) => mapOfferRowToProductCard(o, 0).status === "buy");
}

/** Seskupení „podle kategorie“ — název skupiny. */
export function groupLabelCategory(
  entry: ShoppingListEntry,
  offers: OfferRow[],
): string {
  if (entry.type === "manual") {
    return entry.category?.trim() || "Ostatní";
  }
  const list = getOffersForShoppingEntry(entry, offers);
  const c = list[0]?.category?.trim();
  return c && c !== "" ? c : "Ostatní";
}

/** Seskupení „podle obchodu“. Kategorie bez jednoho obchodu → vlastní skupina. */
export function groupLabelStore(
  entry: ShoppingListEntry,
  offers: OfferRow[],
): string {
  if (entry.type === "manual") return "Bez obchodu";
  const want = stableOfferIdString(entry.offerId);
  const offer = offers.find((item) => stableOfferIdString(item.id) === want);
  return offer ? formatStoreDisplayName(offer.store_id) : "–";
}
