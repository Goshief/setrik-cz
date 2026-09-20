import { useEffect, useState } from "react";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  parseShoppingListOffersPayload,
  SHOPPING_LIST_OFFERS_API_PATH,
} from "@/lib/shoppingListOffersLive";

export function useShoppingListOffers(initialOffers: OfferRow[]): OfferRow[] {
  const [offers, setOffers] = useState(initialOffers);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadLiveOffers() {
      try {
        const response = await fetch(SHOPPING_LIST_OFFERS_API_PATH, {
          signal: controller.signal,
          cache: "no-store",
        });
        const payload: unknown = await response.json().catch(() => null);
        if (cancelled) return;
        const next = parseShoppingListOffersPayload(payload);
        // A transient empty API response must never erase a working catalog
        // and its product imagery while the user is shopping.
        if (next && next.length > 0) setOffers(next);
      } catch {
        // Keep the server-rendered shell usable if the catalog refresh fails.
      }
    }

    void loadLiveOffers();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  return offers;
}
