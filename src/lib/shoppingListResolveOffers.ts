import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import type { OfferRow } from "@/lib/offerDisplay";
import { stableOfferIdString } from "@/lib/offerId";
import { canonicalProductKeyForOffer, normalizeProductNameForMatch } from "@/domain/offers/normalizeName";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

/**
 * Nabídky z props odpovídající jedné položce seznamu (stejná logika jako úspory / úhrada).
 */
export function getOffersForShoppingEntry(
  entry: ShoppingListEntry,
  offers: OfferRow[],
): OfferRow[] {
  if (entry.type === "product") {
    const want = stableOfferIdString(entry.offerId);
    const offer = offers.find((item) => stableOfferIdString(item.id) === want);
    return offer ? [offer] : [];
  }

  const wanted = normalizeProductNameForMatch(entry.label);
  if (!wanted) return [];

  const exact = offers.filter(
    (offer) => canonicalProductKeyForOffer(offer) === wanted,
  );
  if (exact.length > 0) return exact;

  const wantedTokens = wanted
    .replace(/-/g, " ")
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length >= 3);
  if (wantedTokens.length === 0) return [];

  return offers.filter((offer) => {
    const candidate = canonicalProductKeyForOffer(offer).replace(/-/g, " ");
    const candidateTokens = new Set(
      candidate
        .split(" ")
        .map((token) => token.trim())
        .filter(Boolean),
    );
    return wantedTokens.every((token) => candidateTokens.has(token));
  });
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
