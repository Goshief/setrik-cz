"use client";

import { useEffect } from "react";
import { trackLeafletEvent } from "@/lib/leafletAnalytics";

export function LeafletAnalyticsMount({ leafletId }: { leafletId: string }) {
  useEffect(() => {
    trackLeafletEvent({ event: "leaflet_open", leafletId });
  }, [leafletId]);
  return null;
}
