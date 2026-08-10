import { isDbTrue, type OfferRow } from "@/lib/offerDisplay";
import { parsePrice } from "@/lib/parsePrice";
import { isTrustworthyStandardVsCurrent } from "@/lib/offerPriceTrust";

function differs(a: number, b: number): boolean {
  return Math.abs(a - b) > 0.009;
}

/** Řádky pod hlavní cenou v tabulce (před / akce / karta). */
export function offerPriceDetailParts(offer: OfferRow): string[] {
  const total = parsePrice(offer.price_total) ?? 0;
  const standard = parsePrice(offer.price_standard);
  const after = parsePrice(offer.price_after_sale);
  const loyalty = parsePrice(offer.price_with_loyalty_card);
  const hasLoyalty = isDbTrue(offer.has_loyalty_card_price);

  const parts: string[] = [];

  if (
    standard != null &&
    isTrustworthyStandardVsCurrent(standard, total) &&
    standard > total
  ) {
    parts.push(`Před ${standard.toFixed(2)}`);
  }

  if (after != null && differs(after, total)) {
    parts.push(`Akce ${after.toFixed(2)}`);
  }

  if (hasLoyalty && loyalty != null && differs(loyalty, total)) {
    parts.push(`Karta ${loyalty.toFixed(2)}`);
  }

  return parts;
}

export function promoTypeShortLabel(
  promo: string | null | undefined,
): string | null {
  if (promo == null || String(promo).trim() === "") return null;
  switch (String(promo).trim()) {
    case "loyalty_card":
      return "s kartou";
    case "flyer":
      return "leták";
    case "sale_price":
      return "akce";
    case "standard_offer":
      return "běžně";
    default:
      return null;
  }
}
