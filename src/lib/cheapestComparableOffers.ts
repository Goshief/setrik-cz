import { resolveOfferPrice } from "@/domain/offers/priceModel";
import { hasSameComparablePackage } from "@/lib/offerDetailContext";
import type { OfferRow } from "@/lib/offerDisplay";

export function cheapestComparableOffers(offers: OfferRow[], todayYmd: string): OfferRow[] {
  const result: OfferRow[] = [];
  const groups = new Map<string, number[]>();

  for (const offer of offers) {
    const key = offer.comparable_group_key?.trim();
    const price = resolveOfferPrice(offer, "comparison", todayYmd).effectivePrice;
    if (!key || price == null) {
      result.push(offer);
      continue;
    }

    const group = groups.get(key) ?? [];
    const slot = group.find((index) => hasSameComparablePackage(result[index]!, offer));
    if (slot === undefined) {
      group.push(result.length);
      groups.set(key, group);
      result.push(offer);
      continue;
    }

    const previousPrice = resolveOfferPrice(result[slot]!, "comparison", todayYmd).effectivePrice;
    if (previousPrice != null && price < previousPrice) result[slot] = offer;
  }

  return result;
}
