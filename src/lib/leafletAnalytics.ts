export type LeafletAnalyticsEvent =
  | "leaflet_open"
  | "page_change"
  | "fullscreen"
  | "share"
  | "hotspot_open"
  | "offer_detail"
  | "compare_prices"
  | "add_to_list";

export type LeafletAnalyticsPayload = {
  event: LeafletAnalyticsEvent;
  leafletId: string;
  page?: number;
  offerId?: string;
};

/** No cookies, coordinates, email, user id or full URL are sent. */
export function trackLeafletEvent(payload: LeafletAnalyticsPayload): void {
  if (typeof window === "undefined") return;
  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/analytics/leaflet", new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch("/api/analytics/leaflet", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
      credentials: "omit",
    }).catch(() => undefined);
  } catch {
    // Analytics must never affect leaflet UX.
  }
}
