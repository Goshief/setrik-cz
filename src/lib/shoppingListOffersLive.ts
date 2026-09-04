import type { OfferRow } from "@/lib/offerDisplay";

export const SHOPPING_LIST_OFFERS_API_PATH = "/api/shopping-list/offers";

export type ShoppingListOffersApiResponse = {
  offers: OfferRow[];
};

export function parseShoppingListOffersPayload(
  value: unknown,
): OfferRow[] | null {
  if (typeof value !== "object" || value == null) return null;
  const offers = (value as { offers?: unknown }).offers;
  if (!Array.isArray(offers)) return null;
  return offers as OfferRow[];
}
