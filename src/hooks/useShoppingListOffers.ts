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
      for (let attempt = 0; attempt < 3 && !cancelled; attempt++) {
        try {
          const response = await fetch(SHOPPING_LIST_OFFERS_API_PATH, {
            signal: controller.signal,
            cache: "no-store",
          });
          const payload: unknown = response.ok
            ? await response.json().catch(() => null)
            : null;
          if (cancelled) return;
          const next = parseShoppingListOffersPayload(payload);
          // An outage or empty response must never erase a working catalog
          // (including product images and price details) in this session.
          if (next && next.length > 0) {
            setOffers(next);
            return;
          }
        } catch {
          if (cancelled) return;
        }
        if (attempt < 2) {
          await new Promise<void>((resolve) => {
            const timer = window.setTimeout(resolve, 2500);
            controller.signal.addEventListener(
              "abort",
              () => { window.clearTimeout(timer); resolve(); },
              { once: true },
            );
          });
        }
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
