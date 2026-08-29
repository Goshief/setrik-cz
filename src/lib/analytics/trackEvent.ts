"use client";

import { dispatchAnalyticsCustomEvent, isBrowser } from "@/lib/analytics/browserEnv";
import type { EventName, TrackEventPayload } from "@/lib/analytics/events";
import { isEventName, normalizeEventName } from "@/lib/analytics/events";
import { trackEvent as trackCanonicalEvent } from "@/lib/analytics/client";

export type { TrackEventPayload } from "@/lib/analytics/events";
export {
  trackEvent as trackCanonical,
  trackPageView,
  trackSearch,
  trackOfferInteraction,
  flushAnalytics,
} from "@/lib/analytics/client";

/**
 * Fire-and-forget legacy bridge: accepts raw names, maps to catalog, then tracks.
 */
export function trackLegacyEvent(rawName: string, payload: TrackEventPayload = {}): void {
  try {
    const name = normalizeEventName(rawName, payload);
    if (!name) return;
    trackEvent(name, payload);
  } catch {
    /* ignore */
  }
}

export function trackEvent(name: EventName, payload: TrackEventPayload = {}): void {
  try {
    if (!isBrowser()) return;
    if (!isEventName(name)) return;
    dispatchAnalyticsCustomEvent(name, payload);
    trackCanonicalEvent(name, payload);
  } catch {
    /* tracking must never block the UI */
  }
}
