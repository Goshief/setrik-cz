"use client";

import { useEffect } from "react";
import { trackOfferInteraction } from "@/lib/analytics/client";

export function OfferViewTracker({
  offerId,
  storeId,
  category,
}: {
  offerId: string;
  storeId?: string | null;
  category?: string | null;
}) {
  useEffect(() => {
    if (!offerId.trim()) return;
    trackOfferInteraction("view", {
      offerId: offerId.trim(),
      storeId: storeId ?? null,
      category: category ?? null,
      placement: "offer_detail",
    });
  }, [offerId, storeId, category]);

  return null;
}
